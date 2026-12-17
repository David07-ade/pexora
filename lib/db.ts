import { createHash } from "node:crypto"; import { SCHEMA, type Db } from "./schema.ts";
// Postgres in production; an embedded Postgres in .data/ when DATABASE_URL isn't set, so the app runs with no setup.
const g = globalThis as unknown as { pexoraDb?: Promise<Db> };
export const getDb = () => (g.pexoraDb ??= open().catch((e) => { g.pexoraDb = undefined; throw e; }));
async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
    const { PGlite } = await import("@electric-sql/pglite"); const { mkdirSync } = await import("node:fs"); mkdirSync(".data", { recursive: true });
    const lite = new PGlite(".data/pg"); await lite.exec(SCHEMA); return lite as unknown as Db;
  }
  const { default: pg } = await import("pg"); const { readFileSync } = await import("node:fs"); const { join } = await import("node:path");
  const ca = readFileSync(join(process.cwd(), "lib/supabase-ca.crt"), "utf8"); // Supabase signs its own certificates; checking against theirs keeps the connection verified
  const pool = new pg.Pool({ connectionString: url, max: 4, ssl: /supabase\.com/.test(url) ? { ca } : undefined, connectionTimeoutMillis: 30000, idleTimeoutMillis: 10000 }); pool.on("error", (e) => console.error("database connection dropped:", e.message));
  // Setup changes tables, which locks them. Servers start while others are taking payments, so it only runs when the schema has really changed.
  const want = createHash("sha256").update(SCHEMA).digest("hex"), current = async (q: { query: (s: string) => Promise<{ rows: any[] }> }) => (await q.query("select to_regclass('schema_version') is not null as there")).rows[0].there && (await q.query("select hash from schema_version limit 1")).rows[0]?.hash === want;
  if (!(await current(pool))) { const c0 = await pool.connect(); try { await c0.query("begin"); await c0.query("select pg_advisory_xact_lock(7714)"); if (!(await current(c0))) { await c0.query(SCHEMA); await c0.query("create table if not exists schema_version (hash text not null)"); await c0.query("delete from schema_version"); await c0.query("insert into schema_version values ($1)", [want]); } await c0.query("commit"); } catch (e) { await c0.query("rollback").catch(() => {}); throw e; } finally { c0.release(); } }
  const once = async <T,>(fn: (tx: any) => Promise<T>) => { const c = await pool.connect(); try { await c.query("begin"); const r = await fn(c); await c.query("commit"); return r; } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); } };
  // If Postgres cancels a transaction to break a deadlock, everything in it was undone, so it's safe to run it again.
  const transaction = async <T,>(fn: (tx: any) => Promise<T>): Promise<T> => { for (let i = 0; ; i++) { try { return await once(fn); } catch (e: any) { if (i === 3 || !["40P01", "40001"].includes(e.code)) throw e; await new Promise((r) => setTimeout(r, 40 * (i + 1) + Math.random() * 60)); } } };
  return { query: (s, p) => pool.query(s, p), transaction };
}
