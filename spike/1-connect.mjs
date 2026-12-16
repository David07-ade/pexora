import fs from "node:fs"; import { serve, open, keys } from "./lib.mjs";
const s = await serve(); const K = keys();
for (const n of ["agent", "provider"]) {
  const { ctx, p } = await open(n); if (!K[n]) { K[n] = await p.evaluate(() => window.newKeys()); fs.writeFileSync("keys.json", JSON.stringify(K)); }
  console.log(n, "isolated:", await p.evaluate(() => crossOriginIsolated), "address:", await p.evaluate((k) => window.address(k), K[n].ckb), "balance:", await p.evaluate((k) => window.balance(k), K[n].ckb));
  const t = Date.now(); const i = await p.evaluate(([a, k]) => window.boot(a, k), [n, K[n]]); console.log(n, "started in", Date.now() - t, "ms, version", i.version, "pubkey", i.pubkey);
  const peers = await p.evaluate(async () => { try { await f.connectPeer({ address: BOTTLE.address, save: true }); } catch (e) { return "connect error: " + e; } for (let i = 0; i < 20; i++) { const l = await f.listPeers(); if (l.peers.length) return l.peers.map((x) => x.pubkey.slice(0, 14)); await new Promise((r) => setTimeout(r, 1000)); } return []; });
  console.log(n, "peers:", JSON.stringify(peers)); await p.evaluate(() => f.stop()).catch((e) => console.log("stop", e.message.slice(0, 120))); await ctx.close();
}
s.close();
