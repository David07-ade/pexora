// Serves the isolated page and opens one persistent browser profile per node.
import http from "node:http"; import fs from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire("C:/Users/D/luckwire/package.json")("@playwright/test");
export async function serve(port = 4310) {
  const s = http.createServer((q, r) => {
    const h = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "credentialless" };
    if (q.url.startsWith("/page.js")) { r.writeHead(200, { ...h, "content-type": "text/javascript" }); return r.end(fs.readFileSync("out/page.js")); }
    r.writeHead(200, { ...h, "content-type": "text/html" }); r.end('<!doctype html><title>spike</title><script type="module" src="/page.js"></script>');
  }); await new Promise((ok) => s.listen(port, "127.0.0.1", ok)); return s;
}
export async function open(name, port = 4310) {
  const ctx = await chromium.launchPersistentContext(`profile-${name}`, { headless: true }); const p = ctx.pages()[0] ?? await ctx.newPage();
  p.on("pageerror", (e) => console.log(`[${name}] pageerror`, e.message.slice(0, 300)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); return { ctx, p };
}
export const keys = () => (fs.existsSync("keys.json") ? JSON.parse(fs.readFileSync("keys.json", "utf8")) : {});
