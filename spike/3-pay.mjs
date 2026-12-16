import fs from "node:fs"; import { serve, open, keys } from "./lib.mjs";
const s = await serve(); const K = keys(); const N = {}; const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const J = (x) => JSON.stringify(x); const ckb = (h) => Number(BigInt(h)) / 1e8;
for (const n of ["agent", "provider"]) { N[n] = await open(n); await N[n].p.evaluate(([a, k]) => window.boot(a, k), [n, K[n]]);
  await N[n].p.evaluate(async () => { for (let i = 0; i < 25; i++) { try { await f.connectPeer({ address: BOTTLE.address, save: true }); } catch {} if ((await f.listPeers()).peers.length) return; await new Promise((r) => setTimeout(r, 1000)); } throw new Error("no peer"); }); log(n, "connected"); }
const chans = (n) => N[n].p.evaluate(async () => (await f.listChannels({})).channels);
for (const n of ["agent", "provider"]) if (!(await chans(n)).length) log(n, "open_channel", J(await N[n].p.evaluate(() => f.openChannel({ pubkey: BOTTLE.pubkey, funding_amount: "0x" + (500n * 100000000n).toString(16), public: true })).catch((e) => "ERR " + e.message.slice(0, 300))));
const last = {}; const t0 = Date.now(); let ready = false;
while (Date.now() - t0 < 480000 && !ready) { ready = true; for (const n of ["agent", "provider"]) { const c = (await chans(n))[0]; const st = c ? c.state.state_name : "none"; if (st !== last[n]) { log(n, "channel", st); last[n] = st; } if (!/^(channel_?ready)$/i.test(st)) ready = false; } if (!ready) await new Promise((r) => setTimeout(r, 4000)); }
for (const n of ["agent", "provider"]) for (const c of await chans(n)) log(n, c.state.state_name, "local", ckb(c.local_balance), "remote", ckb(c.remote_balance));
if (ready) {
  const inv = await N.provider.p.evaluate(() => f.newInvoice({ amount: "0x" + (2n * 100000000n).toString(16), currency: "Fibt", description: "dataset-analysis", expiry: "0xe10", allow_trampoline_routing: true })).catch((e) => ({ err: e.message })); log("invoice", J(inv).slice(0, 260));
  if (inv.invoice_address) for (const tag of ["first", "duplicate"]) { const t = Date.now();
    const r = await N.agent.p.evaluate((i) => f.sendPayment({ invoice: i, trampoline_hops: [BOTTLE.pubkey], max_fee_amount: "0x5f5e100" }), inv.invoice_address).catch((e) => ({ err: String(e.message || e).slice(0, 400) })); log(tag, "send_payment", J(r).slice(0, 420));
    if (r.payment_hash) for (let i = 0; i < 60; i++) { const g = await N.agent.p.evaluate((h) => f.getPayment({ payment_hash: h }), r.payment_hash); if (!/Created|Inflight/.test(g.status)) { log(tag, g.status, "fee", ckb(g.fee), g.failed_error || "", Date.now() - t, "ms"); break; } await new Promise((q) => setTimeout(q, 300)); } }
  for (const n of ["agent", "provider"]) for (const c of await chans(n)) log(n, "after: local", ckb(c.local_balance), "remote", ckb(c.remote_balance));
}
for (const n of ["agent", "provider"]) { await N[n].p.evaluate(() => f.stop()).catch((e) => log("stop", e.message.slice(0, 100))); await N[n].ctx.close(); } s.close();
