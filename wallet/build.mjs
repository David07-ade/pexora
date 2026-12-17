// Builds the browser wallet into one file named after its contents, so a browser downloads it once and keeps it.
import { build } from "esbuild"; import { createHash } from "node:crypto"; import { mkdirSync, rmSync, writeFileSync } from "node:fs";
const { outputFiles: [f] } = await build({ entryPoints: ["wallet/node.js"], bundle: true, minify: true, format: "esm", write: false, logLevel: "warning" }); const name = createHash("sha256").update(f.contents).digest("hex").slice(0, 16);
rmSync("public/wallet", { recursive: true, force: true }); mkdirSync("public/wallet", { recursive: true }); writeFileSync(`public/wallet/${name}.js`, f.contents); writeFileSync("lib/wallet-file.json", JSON.stringify({ url: `/wallet/${name}.js`, size: f.contents.length }));
