// node shot.mjs <outDir> <path...> : screenshots at desktop and phone widths, reporting console errors and sideways overflow
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs"; const { chromium } = createRequire("C:/Users/D/luckwire/package.json")("@playwright/test");
const [dir, ...names] = process.argv.slice(2); const paths = names.map((n) => (n === "home" ? "/" : "/" + n)); // names, not paths: Git Bash rewrites a bare slash
 mkdirSync(dir, { recursive: true }); const b = await chromium.launch();
for (const [w, h] of [[1440, 900], [390, 844]]) for (const path of paths) { const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = []; p.on("console", (m) => m.type() === "error" && errs.push(m.text())); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://localhost:4320" + path, { waitUntil: "networkidle" }); if (path === "/") { await p.getByRole("button", { name: "Ask to pay" }).click(); await p.waitForTimeout(700); }
  const n = (path === "/" ? "home" : path.slice(1).replaceAll("/", "-")) + "-" + w; await p.screenshot({ path: `${dir}/${n}.png` }); await p.screenshot({ path: `${dir}/${n}-full.png`, fullPage: true });
  console.log(n, "overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), "errors", errs.slice(0, 3)); await p.close(); } await b.close();
