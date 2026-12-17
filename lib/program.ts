import file from "./wallet-file.json";
// Some connections crawl at a fraction of the line's speed while a new one is fine. If ours looks set to take too long, we also fetch the same program from the public copy of fiber-js and use whichever arrives first.
const TOO_LONG = 10_000, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The public copy carries the program as text. Nothing from there runs unless its fingerprint is the one we built with. */
async function fromPublicCopy(signal: AbortSignal) {
  const r = await fetch(file.copy, { signal, credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error("no public copy"); const text = new TextDecoder("latin1").decode(new Uint8Array(await r.arrayBuffer(), file.from, file.length));
  const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join(""); if (sha !== file.sha) throw new Error("the public copy doesn't match"); return WebAssembly.compile(bytes);
}
export async function loadProgram(at: (u: string) => string): Promise<WebAssembly.Module> {
  const stop = new AbortController(); let got = 0, over = false;
  const ours = (async () => { const r = await fetch(at(file.wasm), { signal: stop.signal }); if (!r.ok || !r.body) throw new Error("no program");
    const counted = r.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(c, out) { got += c.length; out.enqueue(c); } })); return WebAssembly.compileStreaming(new Response(counted, { headers: { "content-type": "application/wasm" } })); })();
  const backup = (async () => { const seen = [0]; for (;;) { await wait(500); if (over) throw new Error("not needed"); seen.push(got); if (got >= file.size) { await ours; throw new Error("not needed"); } if (seen.length < 7) continue; const lately = (got - seen[seen.length - 7]) / 3000; if ((file.size - got) / Math.max(lately, 0.001) > TOO_LONG) return fromPublicCopy(stop.signal); } })();
  backup.catch(() => {}); try { return await Promise.any([ours, backup]); } catch { throw await ours.catch((e) => e); } finally { over = true; stop.abort(); }
}
