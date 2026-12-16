import { SCHEMA, type Db } from "./schema.ts";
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
  const c0 = await pool.connect(); try { await c0.query("begin"); await c0.query("select pg_advisory_xact_lock(7714)"); await c0.query(SCHEMA); await c0.query("commit"); } catch (e) { await c0.query("rollback").catch(() => {}); throw e; } finally { c0.release(); } // one server sets up at a time
  return { query: (s, p) => pool.query(s, p), transaction: async (fn) => { const c = await pool.connect(); try { await c.query("begin"); const r = await fn(c); await c.query("commit"); return r; } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); } } };
}
