// A Fiber node that lives in the browser tab. Testnet only. Once a wallet is in this browser, its keys stay here.
import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js"; import { parseDocument } from "yaml"; import { ccc } from "@ckb-ccc/core"; import { pack, unpack } from "./saved.js";
const PEER = { pubkey: "0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71", address: "/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo" };
const hex = (u) => "0x" + [...u].map((b) => b.toString(16).padStart(2, "0")).join(""), bytes = (h) => Uint8Array.from(h.slice(2).match(/../g), (x) => parseInt(x, 16)), num = (n) => "0x" + BigInt(n).toString(16), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keysAt = (name) => "pexora-keys-" + name, newKeys = () => ({ fiber: hex(randomSecretKey()), ckb: hex(randomSecretKey()) });
const moving = (ch) => BigInt(ch?.offered_tlc_balance ?? 0) + BigInt(ch?.received_tlc_balance ?? 0) > 0n;
// Each wallet has a generation. If a channel is jammed beyond repair, we move to a fresh identity instead of leaving the owner stuck.
const gen = (role) => Number(localStorage.getItem("pexora-gen-" + role) ?? 0), slotName = (role, g) => (g ? `${role}-${g}` : role), slot = (role) => slotName(role, gen(role)), use = (role, g) => localStorage.setItem("pexora-gen-" + role, String(g));
// A wallet the network won't take back yet is parked, not thrown away: the next time this one is refused, we switch back to it.
const parked = (role) => { const g = localStorage.getItem("pexora-spare-" + role); return g !== null && localStorage.getItem("pexora-opened-" + slotName(role, Number(g))) ? Number(g) : null; }, park = (role, g) => localStorage.setItem("pexora-spare-" + role, String(g));
const nextSlot = (role) => { const top = Math.max(gen(role), Number(localStorage.getItem("pexora-spare-" + role) ?? 0), Number(localStorage.getItem("pexora-top-" + role) ?? 0)) + 1; localStorage.setItem("pexora-top-" + role, String(top)); use(role, top); };
// Tells "the network is refusing this wallet" apart from "this phone can't reach the network".
const reachable = () => new Promise((r) => { const done = (v) => { clearTimeout(t); r(v); ws.onopen = ws.onerror = null; ws.close(); }, ws = new WebSocket("wss://" + PEER.address.split("/")[2] + "/"), t = setTimeout(() => done(false), 5000); ws.onopen = () => done(true); ws.onerror = () => done(false); });
/** starter(role) may return a wallet whose channel is already open. Without one, we make the wallet here, which needs two real transactions. */
export async function openWallet(role, opts) {
  const { onStage = () => {}, onLost = () => {}, onRefused = () => {}, mayMove = async () => false, session = { ends: {} }, moved = false, fund, starter, wasm } = opts, { starter: _, ...same } = opts; // session.over means the page has closed this wallet, for example because another tab took it
  const name = slot(role), db = "pexora-" + name;
  if (!crossOriginIsolated) throw Object.assign(new Error("This browser can't run the wallet."), { unsupported: true });
  let ready = false; const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!localStorage.getItem(keysAt(name))) { const s = await starter?.(role).catch(() => null); if (s) { try { await unpack(db, s.db); ready = true; } catch (e) { console.error(e); nextSlot(role); return openWallet(role, same); } } localStorage.setItem(keysAt(name), JSON.stringify(s ? s.keys : newKeys())); }
  const keys = JSON.parse(localStorage.getItem(keysAt(name))), client = new ccc.ClientPublicTestnet(), signer = new ccc.SignerCkbPrivateKey(client, keys.ckb);
  let f; const startOver = async (more) => { kill(); nextSlot(role); return openWallet(role, { ...same, ...more }); };
  onStage("starting");
  const config = () => { const c = parseDocument(f.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), { schema: "failsafe" }); c.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/0"); c.setIn(["fiber", "bootnode_addrs"], [PEER.address]); c.setIn(["fiber", "announce_listening_addr"], "false"); return c.toString(); };
  let over = false; const boot = async () => { if (session.over) throw Object.assign(new Error("The wallet was closed."), { quiet: true }); f = new Fiber(); const w = f.fiberWorker, post = w.postMessage; w.postMessage = (m) => { delete w.postMessage; post.call(w, { ...m, wasm }); }; // hands over the compiled program, see build.mjs
    await f.start(config(), bytes(keys.fiber), bytes(keys.ckb), undefined, "error", db); };
  // Ends a node that has stopped answering, and lets go of anyone still waiting for it. Like closing the tab, everything it needs is already saved.
  const kill = () => { const e = Object.assign(new Error("The wallet is restarting."), { quiet: true }); f.workerFailure = e; f.workerAbort.abort(e); f.fiberWorker.terminate(); f.dbWorker.terminate(); };
  session.ends[role] = () => { over = true; kill(); };
  await boot();
  // Other nodes can be connected too. Only the one that holds our channel counts.
  const within = (ms, p) => Promise.race([p, wait(ms).then(() => { throw new Error("too slow"); })]);
  const linked = async () => (await within(6000, f.listPeers())).peers.some((p) => p.pubkey.replace(/^0x/, "") === PEER.pubkey.slice(2));
  if (local) (window.pexoraDebug ??= {})[role] = { get f() { return f; }, PEER, linked, crash: () => f.fiberWorker.terminate(), lose: () => { f.listChannels = async () => ({ channels: [] }); } }; // local testing only
  // One dial at a time: two at once collide. Each gets about six seconds, and one that hangs is cut before the next.
  let waking = null; const connect = async (tries = 112) => { for (let i = 0; i < tries; i++) { if (session.over) throw Object.assign(new Error("The wallet was closed."), { quiet: true }); if (await linked()) return; const k = i % 28; if (k === 0 && i) f.fiberWorker.postMessage("pexora-cut"); if (k === 2 || (i === 0 && !waking)) await f.connectPeer({ address: PEER.address, save: true }).catch(() => {}); await wait(250); } throw Object.assign(new Error("Couldn't reach the Fiber test network. We'll keep trying."), { away: true }); };
  const channel = async () => (await f.listChannels({})).channels.find((x) => !/clos|abort/i.test(x.state.state_name));
  // "Ready" in the channel list isn't enough after a reconnect: wait until the node can really build a route.
  const route = () => f.sendPayment({ target_pubkey: PEER.pubkey, amount: num(100000000n), keysend: true, dry_run: true }).then(() => true, () => false);
  const routed = async (tries = 150) => { for (let i = 0; i < tries; i++) { if (await route()) return true; if (i % 30 === 29) await connect(); await wait(300); } return false; };
  // Phones cut connections when a page goes to the background and don't always say so. fresh drops the old one first; otherwise a healthy connection is left alone.
  // After an outage the public node can refuse us for up to a minute, until it notices the old connection is gone. That needs patience, so we only restart a node that has crashed or can't route.
  const revive = async (fresh) => {
    try { const up = await within(5000, linked()); if (!fresh && up && (await within(9000, routed(20)))) return; if (fresh || up) f.fiberWorker.postMessage("pexora-cut"); await connect(); if (await within(20000, routed(50))) return; } catch {}
    if ((await within(5000, linked()).catch(() => null)) === false) throw new Error("Your wallet is reconnecting."); kill(); await boot(); await connect(); if (!(await routed(50))) throw new Error("Your wallet is reconnecting."); };
  const wake = (fresh = false) => (waking ??= revive(fresh).finally(() => { waking = null; }));
  onStage("connecting"); const t0 = Date.now(), soon = await connect(22).then(() => true, (e) => { if (e.away) return false; throw e; });
  // When a tab is killed, the network can hold its old connection for a while and refuse the same wallet. Rather than make the owner wait, we open another one.
  // A wallet that never connected can't be refused, the line is just slow. And not while a payment or a bill is unfinished: only this wallet knows how those ended.
  if (!soon) { const up = await reachable(), free = up && !moved && !!localStorage.getItem("pexora-opened-" + name) && (await mayMove().catch(() => false)), here = gen(role); onRefused({ role, up, free, moved, ms: Date.now() - t0 });
    if (free) { const back = parked(role), s = back === null && (await starter?.(role).catch(() => null)); if (back !== null || s) { kill(); if (s) nextSlot(role); else use(role, back); park(role, here); return openWallet(role, { ...same, starter: s ? async () => s : starter, moved: true }); } }
    onStage("waiting"); await connect(720); }
  if (!(await channel())) {
    if (localStorage.getItem("pexora-opened-" + name)) return startOver({ starter }); // it had a channel once, so this one is lost
    onStage("funding"); if ((await signer.getBalance()) < 70000000000n) { await fund(await signer.getRecommendedAddress()); for (let i = 0; (await signer.getBalance()) < 70000000000n; i++) { if (i > 50) throw new Error("The test coins haven't arrived yet. Try again in a minute."); await wait(4000); } }
    onStage("opening"); await f.openChannel({ pubkey: PEER.pubkey, funding_amount: num(50000000000n), public: true });
  }
  for (let i = 0; ; i++) { const ch = await channel(); if (ch?.state.state_name === "ChannelReady") break; if (ch && i === 0) onStage("opening"); if (ready && i > 30) return startOver(); if (i > 520) throw new Error("The channel is taking longer than usual. Reload to keep waiting."); await wait(500); }
  if (!(await routed()) && ready) return startOver();
  // A tab closed mid-payment can leave money half-settled forever. Give it 12 seconds to clear, then start a fresh channel.
  for (let i = 0; moving(await channel()); i++) { if (i === 48) return startOver({ starter }); await wait(250); }
  onStage("ready");
  // Keeps the connection up while the page is open, so it's already there when a payment comes.
  // If the channel itself is gone, which a hard restart can cause, this wallet can't pay any more and onLost asks for a new one.
  localStorage.setItem("pexora-opened-" + name, "1"); let lost = 0;
  (async () => { while (!over) { await wait(4000); if (document.hidden || over) continue; await wake().catch(() => {}); const ch = await channel().catch(() => 0); lost = ch === undefined ? lost + 1 : 0; if (lost === 3 && !over) { over = true; kill(); nextSlot(role); onLost(); } } })();
  // A phone can also kill the node without a word. Anything that takes far too long restarts it, and the caller tries again.
  const watched = (o) => Object.fromEntries(Object.entries(o).map(([k, fn]) => [k, (...a) => within(20000, fn(...a)).catch((e) => { if (e.message === "too slow" || f.workerFailure) { e = Object.assign(new Error("The wallet is restarting."), { quiet: true }); wake(true).catch(() => {}); } throw e; })]));
  return { wake, ...watched({
    balance: async () => { const ch = await channel(); return ch ? { send: BigInt(ch.local_balance) - BigInt(ch.offered_tlc_balance ?? 0), receive: BigInt(ch.remote_balance) } : { send: 0n, receive: 0n }; },
    invoice: async (amount, description) => (await f.newInvoice({ amount: num(amount), currency: "Fibt", description, expiry: "0xe10", allow_trampoline_routing: true })).invoice_address,
    read: async (invoice) => { const { invoice: i } = await f.parseInvoice({ invoice }); return { amount: BigInt(i.amount ?? 0), hash: i.data.payment_hash }; },
    // For the shop's side. A cancelled bill can never be paid, so after this it's safe to call the payment off.
    bill: async (hash) => { try { return (await f.getInvoice({ payment_hash: hash })).status; } catch (e) { if (/not found/i.test(e.message)) return "Unknown"; throw e; } },
    cancel: async (hash) => { await f.cancelInvoice({ payment_hash: hash }).catch(() => {}); return (await f.getInvoice({ payment_hash: hash })).status; },
    health: async () => { const ch = await channel().catch(() => null); return { linked: await linked().catch((e) => String(e.message).slice(0, 80)), state: ch?.state.state_name ?? null, out: String(ch?.offered_tlc_balance ?? 0), in: String(ch?.received_tlc_balance ?? 0) }; },
    // Fiber keeps one payment per invoice, so sending twice can't pay twice.
    pay: async (invoice, maxFee) => { await f.sendPayment({ invoice, trampoline_hops: [PEER.pubkey], max_fee_amount: num(maxFee) }).catch((e) => { if (!/already exists/i.test(e.message)) throw e; }); },
    look: async (hash) => { const p = await f.getPayment({ payment_hash: hash }); return { status: p.status, fee: BigInt(p.fee ?? 0), failure: p.failed_error ?? null }; },
    settled: async () => { for (let i = 0; i < 60; i++) { if (!moving(await channel())) return true; await wait(250); } return false; },
    info: async () => { const ch = await channel(); return { pubkey: (await f.nodeInfo()).pubkey, address: await signer.getRecommendedAddress(), channel: ch?.channel_id ?? null, funding: ch?.channel_outpoint ?? null, onchain: await signer.getBalance(), peers: (await f.listPeers()).peers.length }; },
    }),
    stop: () => { over = true; return f.stop().catch(() => {}); },
    // Stops the node cleanly, then copies it out. Used to prepare starter wallets.
    pack: async () => { over = true; await waking; await f.stop(); return { keys, db: await pack(db) }; },
  };
}
