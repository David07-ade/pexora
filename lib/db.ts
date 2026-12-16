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
  const { default: pg } = await import("pg"); const pool = new pg.Pool({ connectionString: url, max: 4 }); await pool.query(SCHEMA);
  return { query: (s, p) => pool.query(s, p), transaction: async (fn) => { const c = await pool.connect(); try { await c.query("begin"); const r = await fn(c); await c.query("commit"); return r; } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); } } };
}
