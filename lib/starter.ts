import { randomUUID } from "node:crypto"; import type { Db } from "./schema.ts";
const EACH = 3, PER_HOUR = 40; // one visitor can't empty the shelf, and neither can a crowd of fake ones
/** Gives out one ready test wallet, once. Our copy is wiped in the same step, so from then on only the visitor's browser has the keys. */
export async function takeStarter(db: Db, w: string) { return db.transaction(async (tx) => { await tx.query("select 1 from workspaces where id=$1 for update", [w]);
  const n = (await tx.query("select count(*) filter (where workspace_id=$1)::int mine, count(*) filter (where taken_at > now() - interval '1 hour')::int lately from starter_wallets", [w])).rows[0]; if (n.mine >= EACH || n.lately >= PER_HOUR) return null;
  const s = (await tx.query("select id, body from starter_wallets where body is not null order by made_at desc limit 1 for update skip locked")).rows[0]; if (!s) return null; await tx.query("update starter_wallets set body=null, workspace_id=$2, taken_at=now() where id=$1", [s.id, w]); return JSON.parse(s.body); }); }
export const addStarter = (db: Db, body: unknown) => db.query("insert into starter_wallets (id, body) values ($1,$2)", [randomUUID(), JSON.stringify(body)]);
