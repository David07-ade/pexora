"use client"; import { useCallback, useEffect, useRef, useState } from "react"; import Note from "./Note";
type Any = any; type Wallet = { balance(): Promise<{ send: bigint; receive: bigint }>; invoice(a: bigint, d: string): Promise<string>; read(i: string): Promise<{ amount: bigint; hash: string }>; pay(i: string, f: bigint): Promise<void>; look(h: string): Promise<{ status: string; fee: bigint; failure: string | null }>; settled(): Promise<boolean>; stop(): void };
const C = 100_000_000n, KEY = "pexora-agent-key", wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ckb = (v: string | bigint) => { const n = BigInt(v), w = n / C, f = (n % C).toString().padStart(8, "0").replace(/0+$/, "").slice(0, 4); return f ? `${w}.${f}` : `${w}`; };
const call = async (path: string, body?: unknown, key?: string) => { const r = await fetch("/api/" + path, { method: body === undefined ? "GET" : "POST", headers: { "content-type": "application/json", ...(key ? { authorization: "Bearer " + key } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message ?? "Couldn't reach Pexora. Try again."), { status: r.status }); return j; };
const STAGES = ["starting", "connecting", "funding", "opening", "ready"]; const SAY: Record<string, string> = { starting: "Starting", connecting: "Finding the network", funding: "Getting free test coins", opening: "Opening a payment channel", ready: "Ready" };
const MONEY: Record<string, [string, string]> = { queued: ["On its way", "ask"], sending: ["On its way", "ask"], inflight: ["On its way", "ask"], success: ["Paid", "go"], failed: ["Failed", "stop"], blocked: ["Blocked", "stop"], waiting: ["Needs you", "ask"] };
const STORY: Record<string, string> = { "allowance.created": "Allowance created", "rules.changed": "You changed the limits", "payment.requested": "The agent asked to pay", "policy.approved": "Pexora approved it", "policy.needs_approval": "Pexora stopped to ask you", "policy.rejected": "Pexora blocked it", "payment.queued": "You approved it", "payment.blocked": "You said no", "payment.sending": "Your wallet sent it", "payment.inflight": "Travelling through Fiber", "payment.success": "The shop was paid", "payment.failed": "The payment failed", "payment.duplicate": "The agent tried to pay again, so Pexora stopped it", "receipt.verified": "The shop's signed receipt checked out", "receipt.rejected": "A receipt was refused" };

export default function Desk() {
  const [data, setData] = useState<Any>(null), [none, setNone] = useState(false), [stage, setStage] = useState<{ you?: string; shop?: string }>({}), [bal, setBal] = useState<bigint | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(""), [said, setSaid] = useState<{ text: string; tone: "go" | "stop" | "ask" } | null>(null);
  const you = useRef<Wallet | null>(null), shop = useRef<Wallet | null>(null), opening = useRef(false);
  const refresh = useCallback(async () => { try { const d = await call("state"); setData(d); setNone(false); return d; } catch (e: Any) { if (e.status === 401) setNone(true); return null; } }, []);

  const openWallets = useCallback(async () => { if (opening.current || you.current) return; opening.current = true; setErr("");
    try { const url = "/fiber-node.js"; const { openWallet } = await import(/* webpackIgnore: true */ url); const fund = (address: string) => call("faucet", { address });
      const open = (name: "you" | "shop") => openWallet(name, { fund, onStage: (s: string) => setStage((x) => ({ ...x, [name]: s })) }) as Promise<Wallet>;
      const [a, b] = await Promise.all([open("you"), open("shop")]); you.current = a; shop.current = b; setBal((await a.balance()).send);
    } catch (e: Any) { setErr(e.message); } finally { opening.current = false; } }, []);
  useEffect(() => { refresh().then((d) => { if (d && localStorage.getItem(KEY)) openWallets(); }); }, [refresh, openWallets]);

  // Sends approved payments one at a time. The bill's fingerprint is saved before any money moves, so a closed tab can pick up safely.
  useEffect(() => { let live = true; const tell = (p: Any, status: string, more = {}) => call("wallet", { paymentId: p.id, status, ...more });
    const settle = async (p: Any, hash: string) => { for (;;) { const s = await you.current!.look(hash); if (s.status === "Success") { await Promise.all([you.current!.settled(), shop.current?.settled()]); await tell(p, "success", { fee: s.fee.toString() }); if (p.sample) await call("sample-delivery", { paymentId: p.id }); setSaid({ text: "Paid", tone: "go" }); return; } if (s.status === "Failed") { await tell(p, "failed", { failure: s.failure ?? "Failed" }); setSaid({ text: "Failed", tone: "stop" }); return; } if (!live) return; await wait(500); } };
    const run = async (p: Any) => { const w = you.current!;
      if (p.status === "queued") { let bill; try { bill = await w.read(p.invoice); } catch { await tell(p, "sending"); await tell(p, "failed", { failure: "The bill couldn't be read" }); return; }
        const { changed } = await tell(p, "sending", { paymentHash: bill.hash }); if (!changed) return;
        if (bill.amount !== BigInt(p.amount)) { await tell(p, "failed", { failure: "The bill asks for a different amount" }); return; } p.payment_hash = bill.hash; }
      try { await w.look(p.payment_hash); } catch { try { await w.pay(p.invoice, BigInt(p.max_fee)); } catch (e: Any) { try { await w.look(p.payment_hash); } catch { await tell(p, "failed", { failure: e.message }); return; } } }
      await settle(p, p.payment_hash); };
    (async () => { while (live) { const d = await refresh(); if (d && you.current) { const p = d.payments.filter((x: Any) => ["queued", "sending", "inflight"].includes(x.status)).at(-1); if (p) { p.sample = d.providers.find((v: Any) => v.id === p.provider_id)?.sample; const hold = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", hold); try { await run(p); } catch (e: Any) { setErr(e.message); await wait(2000); } finally { removeEventListener("beforeunload", hold); } await refresh(); } setBal((await you.current.balance().catch(() => ({ send: 0n }))).send); } await wait(1600); } })();
    return () => { live = false; }; }, [refresh]);

  const begin = async () => { setBusy("begin"); setErr(""); try { const { agentKey } = await call("workspace", {}); localStorage.setItem(KEY, agentKey); await refresh(); openWallets(); } catch (e: Any) { setErr(e.message); } setBusy(""); };
  if (none) return <section className="begin"><h1>Open an allowance.</h1><p>You'll get a test wallet that lives in this browser, 20 CKB of allowance for a sample agent, and a sample shop for it to buy from. It takes about two minutes the first time, and it's free.</p><button className="btn" onClick={begin} disabled={!!busy}>{busy ? "Opening" : "Open my allowance"}</button>{err && <p className="err" role="alert">{err}</p>}</section>;
  if (!data) return <p className="loading">Opening your allowance</p>;
  const task = data.tasks[0], agent = data.agents[0], store = data.providers[0], left = BigInt(task.budget) - BigInt(task.spent) - BigInt(task.reserved), ready = stage.you === "ready" && stage.shop === "ready", last = data.payments.find((p: Any) => p.status === "success");

  const ask = async (id: string, amount: bigint, again = false) => { setBusy(id); setErr(""); setSaid(null); try {
    const invoice = again ? last.invoice : await shop.current!.invoice(amount, "Sample dataset"); const r = await call("v1/payments", { task_id: task.id, provider_id: store.id, amount: ckb(amount), invoice, idempotency_key: crypto.randomUUID() }, localStorage.getItem(KEY)!);
    setSaid(r.duplicate ? { text: "Already paid", tone: "stop" } : r.decision === "approved" ? { text: "Approved", tone: "go" } : r.decision === "rejected" ? { text: "Blocked", tone: "stop" } : { text: "Asks you", tone: "ask" }); await refresh(); } catch (e: Any) { setErr(e.message); } setBusy(""); };
  const decide = async (p: Any, approve: boolean) => { setBusy(p.id); try { await call("decide", { paymentId: p.id, approve }); setSaid(approve ? { text: "Approved", tone: "go" } : { text: "You said no", tone: "stop" }); await refresh(); } catch (e: Any) { setErr(e.message); } setBusy(""); };
  const waiting = data.payments.filter((p: Any) => p.status === "waiting");
  return <>
    {!ready && <section className="warm" aria-live="polite"><h2>{stage.you ? "Getting your wallet ready." : "Your wallet is closed."}</h2>{stage.you ? <p>It runs right here in this tab. The first time includes a real transaction on the test network, so give it a minute or two.</p> : <p>Open it so approved payments can go out.</p>}
      {stage.you ? (["you", "shop"] as const).map((n) => <div className="steps" key={n}><b>{n === "you" ? "Your wallet" : "Sample shop"}</b><ol>{STAGES.map((s, i) => <li key={s} className={i < STAGES.indexOf(stage[n] ?? "") || stage[n] === "ready" ? "done" : s === stage[n] ? "now" : ""}>{SAY[s]}</li>)}</ol></div>) : <button className="btn" onClick={openWallets}>Open wallet</button>}</section>}
    {err && <p className="err" role="alert">{err} {!ready && stage.you && <button className="link" onClick={openWallets}>Try again</button>}</p>}
    {waiting.map((p: Any) => <section className="ask-you" key={p.id}><div><h2>{agent.name} wants to spend {ckb(p.amount)} CKB.</h2><p>At {store.name}. {p.reason}</p></div><div className="row"><button className="btn" disabled={!!busy} onClick={() => decide(p, true)}>Approve {ckb(p.amount)} CKB</button><button className="btn quiet" disabled={!!busy} onClick={() => decide(p, false)}>Say no</button></div></section>)}
    <div className="board"><div className="side"><Note left={ckb(left)} total={ckb(task.budget)} name={agent.name} serial={"PX " + agent.id.replace(/\D/g, "").padEnd(8, "0").slice(0, 8).replace(/(.{4})/, "$1 ")} stamp={said} />
        <dl className="sums"><div><dt>Spent</dt><dd>{ckb(task.spent)} CKB</dd></div><div><dt>Set aside</dt><dd>{ckb(task.reserved)} CKB</dd></div><div><dt>In your wallet</dt><dd>{bal === null ? "Opening" : `${ckb(bal)} CKB`}</dd></div></dl>
        <Limits key={[agent.max_payment, agent.approval_above, task.budget, agent.active].join()} agent={agent} task={task} onSaved={refresh} /></div>
      <div className="feed"><div className="try"><h2>Play the agent.</h2><p>These use the same door a real agent would. Asking is all it can do.</p><div className="tries">
          <button className="btn quiet" disabled={!ready || !!busy} onClick={() => ask("buy", 2n * C)}>Buy a 2 CKB dataset</button><button className="btn quiet" disabled={!ready || !!busy} onClick={() => ask("big", 4n * C)}>Buy a 4 CKB report</button><button className="btn quiet" disabled={!ready || !!busy} onClick={() => ask("over", 9n * C)}>Try to spend 9 CKB</button><button className="btn quiet" disabled={!ready || !!busy || !last} onClick={() => ask("again", BigInt(last.amount), true)}>Pay the last bill again</button></div></div>
        <h2 className="h-small">Payments</h2>{data.payments.length === 0 ? <p className="nothing">Nothing yet. Ask for a dataset and watch it go through.</p> : <ul className="pays">{data.payments.map((p: Any) => <Pay key={p.id} p={p} store={store.name} events={data.events.filter((e: Any) => e.payment_id === p.id)} />)}</ul>}</div></div></>;
}

function Pay({ p, store, events }: { p: Any; store: string; events: Any[] }) {
  const [m, tone] = MONEY[p.status]; const work = p.receipt ? ["Delivered, receipt signed", "go"] : p.status === "success" ? ["Not delivered yet", "ask"] : null;
  return <li><details><summary><strong>{ckb(p.amount)} CKB</strong><span className="where">{store}</span><b className={tone}>{m}</b><b className={work ? work[1] : "none"}>{work ? work[0] : ""}</b></summary>
    <div className="story">{p.status === "blocked" && <p>{p.reason}</p>}{p.help && <p><b>{p.help.title}.</b> {p.help.next}</p>}
      <ol>{[...events].reverse().map((e) => <li key={e.seq}><time>{new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>{STORY[e.kind] ?? e.kind}{e.kind === "receipt.rejected" && `: ${e.detail.reason}`}</li>)}</ol>
      {p.fee && <p>Network fee: {ckb(p.fee)} CKB</p>}{p.payment_hash && <p>Payment ID <code>{p.payment_hash}</code></p>}{p.receipt && <p>What was delivered, as a fingerprint <code>{p.receipt.output_hash}</code></p>}</div></details></li>;
}

function Limits({ agent, task, onSaved }: { agent: Any; task: Any; onSaved: () => Promise<Any> }) {
  const [max, setMax] = useState(ckb(agent.max_payment)), [over, setOver] = useState(ckb(agent.approval_above)), [total, setTotal] = useState(ckb(task.budget)), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const save = async (active: boolean) => { setBusy(true); setMsg(""); try { await call("rules", { agentId: agent.id, taskId: task.id, maxPayment: max, approvalAbove: over, budget: total, active, days: 7 }); setMsg("Saved"); await onSaved(); } catch (e: Any) { setMsg(e.message); } setBusy(false); };
  return <form className="limits-form" onSubmit={(e) => { e.preventDefault(); save(agent.active); }}><h2 className="h-small">Limits</h2>
    <label>Total allowance<span><input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />CKB</span></label><label>Most it can pay at once<span><input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />CKB</span></label><label>Ask me above<span><input inputMode="decimal" value={over} onChange={(e) => setOver(e.target.value)} />CKB</span></label>
    <p className="until">Good until {new Date(agent.expires_at).toLocaleDateString(undefined, { day: "numeric", month: "long" })}. Saving renews it for 7 days.</p>
    <div className="row"><button className="btn small" disabled={busy}>Save limits</button><button type="button" className="link" disabled={busy} onClick={() => save(!agent.active)}>{agent.active ? "Pause this agent" : "Let it spend again"}</button></div><p role="status" className="msg">{msg}</p></form>;
}
