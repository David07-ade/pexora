import { createHash, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { audit, explain } from "./guard.ts"; import type { Db } from "./schema.ts";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const C = 100_000_000n; const token = (p: string) => p + randomBytes(24).toString("base64url");
export async function createWorkspace(db: Db) {
  const ownerKey = token("own_"), agentKey = token("pex_"), w = randomUUID(), a = randomUUID(), shop = randomUUID(), t = randomUUID(); const k = generateKeyPairSync("ed25519");
  await db.transaction(async (tx) => {
    await tx.query("insert into workspaces (id,key_hash) values ($1,$2)", [w, hash(ownerKey)]);
    await tx.query("insert into agents (id,workspace_id,name,key_hash) values ($1,$2,'Research agent',$3)", [a, w, hash(agentKey)]);
    await tx.query("insert into providers (id,workspace_id,name,public_key,sample_key) values ($1,$2,'Sample data shop',$3,$4)", [shop, w, k.publicKey.export({ type: "spki", format: "pem" }), k.privateKey.export({ type: "pkcs8", format: "pem" })]);
    await tx.query("insert into policies values ($1,$2,$3,$4,now() + interval '7 days')", [a, 5n * C, 3n * C, [shop]]);
    await tx.query("insert into tasks (id,agent_id,title,budget) values ($1,$2,'Market research',$3)", [t, a, 20n * C]);
    await audit(tx, "allowance.created", { budget: 20n * C }, t);
  });
  return { ownerKey, agentKey };
}
export const ownerOf = async (db: Db, key?: string) => (key ? (await db.query("select id from workspaces where key_hash=$1", [hash(key)])).rows[0]?.id as string | undefined : undefined);
export const agentOf = async (db: Db, key?: string) => (key ? (await db.query("select * from agents where key_hash=$1", [hash(key)])).rows[0] : undefined);
export async function state(db: Db, w: string) {
  const q = async (s: string) => (await db.query(s, [w])).rows;
  const agents = await q("select a.id,a.name,a.active,p.max_payment,p.approval_above,p.approved_providers,p.expires_at from agents a left join policies p on p.agent_id=a.id where a.workspace_id=$1");
  const tasks = await q("select t.* from tasks t join agents a on a.id=t.agent_id where a.workspace_id=$1 order by t.created_at");
  const providers = await q("select id,name,sample_key is not null as sample from providers where workspace_id=$1");
  const payments = (await q("select p.*, r.body as receipt, r.received_at from payments p join agents a on a.id=p.agent_id left join service_receipts r on r.payment_id=p.id where a.workspace_id=$1 order by p.created_at desc limit 100")).map((p) => ({ ...p, help: p.failure ? explain(p.failure) : null }));
  const events = await q("select e.* from audit_events e join tasks t on t.id=e.task_id join agents a on a.id=t.agent_id where a.workspace_id=$1 order by e.seq desc limit 200");
  return { agents, tasks, providers, payments, events };
}
export async function setRules(db: Db, w: string, agentId: string, r: { maxPayment: bigint; approvalAbove: bigint; budget: bigint; taskId: string; active: boolean; days: number }) {
  if (r.maxPayment <= 0n || r.approvalAbove < 0n || r.budget < 0n || !(r.days > 0 && r.days <= 365)) throw new Error("Those limits aren't valid.");
  await db.transaction(async (tx) => {
    const t = (await tx.query("select t.* from tasks t join agents a on a.id=t.agent_id where t.id=$1 and a.id=$2 and a.workspace_id=$3 for update of t", [r.taskId, agentId, w])).rows[0]; if (!t) throw new Error("Not found.");
    if (r.budget < BigInt(t.reserved) + BigInt(t.spent)) throw new Error("The allowance can't be less than what's already spent or on its way.");
    await tx.query("update tasks set budget=$2 where id=$1", [r.taskId, r.budget]); await tx.query("update agents set active=$2 where id=$1", [agentId, r.active]);
    await tx.query("update policies set max_payment=$2, approval_above=$3, expires_at=now() + make_interval(days => $4) where agent_id=$1", [agentId, r.maxPayment, r.approvalAbove, r.days]);
    await audit(tx, "rules.changed", { ...r }, r.taskId);
  });
}
