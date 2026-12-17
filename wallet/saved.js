// Copies a stopped Fiber node out of this browser's storage, or into it. The node keeps everything in one IndexedDB table of byte strings.
const done = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const to64 = (a) => { let s = ""; for (const b of a) s += String.fromCharCode(b); return btoa(s); }, from64 = (t) => Array.from(atob(t), (c) => c.charCodeAt(0));
const open = (name) => { const q = indexedDB.open(name + "/store", 1); q.onupgradeneeded = () => q.result.createObjectStore("main-store").createIndex("key", "key", { unique: true }); return done(q); };
const GRAPH = new Set([96, 97]); // what the node has heard about the public network: 97% of the size, and it hears it again by itself
export async function pack(name) { const db = await open(name), s = db.transaction("main-store").objectStore("main-store"), [k, v] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]); db.close(); return k.flatMap((x, i) => (GRAPH.has(x[0]) ? [] : [[to64(x), to64(v[i])]])); }
export async function unpack(name, rows) { const db = await open(name), t = db.transaction("main-store", "readwrite"), s = t.objectStore("main-store"); for (const [k, v] of rows) s.put(from64(v), from64(k)); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); db.close(); }
