// Kills the browser at awkward moments during a real payment, then checks that nothing is paid twice, lost, or stuck. node crash.mjs
import { createRequire } from "node:module"; const { chromium } = createRequire("C:/Users/D/luckwire/package.json")("@playwright/test");
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", ...a), prof = "C:/Users/D/pexora/.data/visitor"; const C = 1e8;
const open = async () => { const x = await chromium.launchPersistentContext(prof, { headless: true }); const p = x.pages()[0]; await p.goto("http://localhost:4320/app/shops"); return { x, p }; };
const state = (p) => p.evaluate(() => fetch("/api/state").then((r) => r.json())); const ready = (p) => p.getByText("Wallet open").first().waitFor({ timeout: 300000 });
let bad = 0;
for (const ms of [0, 300, 900, 1500, 2200, 3000]) {
  let { x, p } = await open(); await ready(p); const before = await state(p); const ag = before.agents.find((a) => a.name === "Research agent"), tk = (d) => d.tasks.find((t) => t.agent_id === ag.id), t = tk(before); if ((t.budget - t.spent - t.reserved) / C < 6) await p.evaluate(([a, b]) => fetch("/api/agents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: a.id, name: a.name, role: a.role, shops: a.approved_providers, maxPayment: "5", approvalAbove: "3", budget: String(b / 1e8 + 20), active: true, days: 7 }) }), [ag, Number(t.budget)]);
  const shot = p.waitForResponse((r) => r.url().includes("/v1/payments")); await p.locator(".goods li", { hasText: "Market dataset" }).getByRole("button").click(); const id = (await (await shot).json()).payment_id; await p.waitForTimeout(ms);
  const at = (await state(p)).payments.find((q) => q.id === id).status; const cdp = await x.newCDPSession(p); cdp.send("Page.crash").catch(() => {}); await p.waitForTimeout(300).catch(() => {}); await Promise.race([x.close(), new Promise((r) => setTimeout(r, 4000))]);
  ({ x, p } = await open()); let q, n = Date.now(); for (let i = 0; i < 480; i++) { q = (await state(p)).payments.find((q) => q.id === id); if (["success", "failed"].includes(q.status) && (q.status === "failed" || q.receipt)) break; await p.waitForTimeout(500); }
  const rec = ((Date.now() - n) / 1000).toFixed(0); await ready(p); const old = (await state(p)).payments[0].id; await p.locator(".goods li", { hasText: "Market dataset" }).getByRole("button").click(); let nx; for (let i = 0; i < 160; i++) { nx = (await state(p)).payments[0]; if (nx.id !== old && ["success", "failed"].includes(nx.status)) break; await p.waitForTimeout(250); }
  const d = await state(p), paid = d.payments.filter((v) => v.status === "success" && v.agent_id === ag.id).reduce((a, v) => a + Number(v.amount) + Number(v.fee), 0), sums = d.payments.length < 100 ? paid === Number(tk(d).spent) : true;
  const ok = ["success", "failed"].includes(q.status) && nx.status === "success" && sums && Number(tk(d).reserved) === 0; if (!ok) bad++;
  log(`killed ${ms}ms in (${at}) -> ${q.status}${q.receipt ? " + receipt" : ""}${q.failure ? " [" + q.failure.slice(0, 90) + "]" : ""} after ${rec}s | next payment: ${nx.status} ${nx.failure?.slice(0, 80) ?? ""} | books match: ${sums} | nothing stuck: ${Number(tk(d).reserved) === 0} ${ok ? "OK" : "BAD"}`); await x.close();
}
log(bad ? bad + " BAD" : "all OK");
