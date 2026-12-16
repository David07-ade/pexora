import { serve, open, keys } from "./lib.mjs";
const s = await serve(); const K = keys(); const { ctx, p } = await open("agent"); const addr = {};
for (const n of ["agent", "provider"]) {
  addr[n] = await p.evaluate((k) => window.address(k), K[n].ckb); const bal = await p.evaluate((k) => window.balance(k), K[n].ckb);
  if (Number(bal) > 1000) { console.log(n, "already funded", bal); continue; }
  const r = await fetch("https://faucet-api.nervos.org/claim_events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ claim_event: { address_hash: addr[n], amount: "10000" } }) });
  console.log(n, "faucet", r.status, (await r.text()).slice(0, 220));
}
for (const n of ["agent", "provider"]) { let b = 0; for (let i = 0; i < 40 && !(b > 1000); i++) { b = Number(await p.evaluate((k) => window.balance(k), K[n].ckb)); if (!(b > 1000)) await new Promise((r) => setTimeout(r, 6000)); } console.log(n, "balance", b, "CKB"); }
await ctx.close(); s.close();
