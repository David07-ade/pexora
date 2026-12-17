// Throwaway agents for the attacks on /judges. Nobody owns them and no wallet is attached, so an approved payment can never be sent.
import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto"; import { AskError } from "./guard.ts"; import { createAgent, hash } from "./workspace.ts"; import type { Db } from "./schema.ts";
const C = 100_000_000n, PER_HOUR = 400;
export async function openSandbox(db: Db) {
  const old = "select id from workspaces where id like 'sandbox-%' and created_at < now() - interval '1 hour'", agents = `select id from agents where workspace_id in (${old})`;
  await db.transaction(async (tx) => { await tx.query(`delete from payments where agent_id in (${agents})`); await tx.query(`delete from tasks where agent_id in (${agents})`); await tx.query(`delete from policies where agent_id in (${agents})`); await tx.query(`delete from agents where workspace_id in (${old})`); await tx.query(`delete from providers where workspace_id in (${old})`); await tx.query("delete from workspaces where id like 'sandbox-%' and created_at < now() - interval '1 hour'"); });
  if ((await db.query("select count(*)::int n from workspaces where id like 'sandbox-%'")).rows[0].n >= PER_HOUR) throw new AskError("slow_down", "Lots of people are attacking right now. Try again in a few minutes.");
  const w = "sandbox-" + randomUUID(), shop = randomUUID(); await db.query("insert into workspaces (id,key_hash) values ($1,$2)", [w, hash(randomBytes(32).toString("hex"))]); // the owner key is never kept, so nobody can approve anything here
  await db.query("insert into providers (id,workspace_id,name,public_key) values ($1,$2,'Sandbox shop',$3)", [shop, w, generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" })]);
  const { key } = await createAgent(db, w, { name: "Sandbox agent", role: "Here to be attacked", budget: 20n * C, maxPayment: 5n * C, approvalAbove: 3n * C, shops: [shop], days: 1 }); return { key, shop };
}
