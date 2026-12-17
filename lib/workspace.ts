import { createHash, createPublicKey, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { AskError, audit, explain } from "./guard.ts"; import type { Db, Q } from "./schema.ts";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const C = 100_000_000n; const token = (p: string) => p + randomBytes(24).toString("base64url");
const SAMPLES = [{ name: "Research agent", role: "Buys data and reports", budget: 20n * C, maxPayment: 5n * C, approvalAbove: 3n * C }, { name: "Support agent", role: "Pays for translations", budget: 10n * C, maxPayment: 2n * C, approvalAbove: 2n * C }, { name: "News agent", role: "Reads the headlines for you", budget: 15n * C, maxPayment: 3n * C, approvalAbove: 2n * C }];
export type AgentIn = { name: string; role: string; budget: bigint; maxPayment: bigint; approvalAbove: bigint; shops: string[]; days: number };
const check = (r: AgentIn) => { if (!r.name.trim() || r.name.length > 40 || r.role.length > 80) throw new AskError("bad_rules", "Give the agent a name of up to 40 letters."); if (r.maxPayment <= 0n || r.approvalAbove < 0n || r.budget < 0n || !(Number.isInteger(r.days) && r.days > 0 && r.days <= 365)) throw new AskError("bad_rules", "Those limits aren't valid."); };
async function addAgent(tx: Q, w: string, r: AgentIn & { id: string; key: string }) {
  check(r); const t = randomUUID(); await tx.query("insert into agents (id,workspace_id,name,role,key_hash,created_at) values ($1,$2,$3,$4,$5,clock_timestamp())", [r.id, w, r.name.trim(), r.role.trim(), hash(r.key)]);
  const shops = (await tx.query("select id from providers where workspace_id=$1 and id = any($2)", [w, r.shops])).rows.map((x) => x.id);
  await tx.query("insert into policies values ($1,$2,$3,$4,now() + make_interval(days => $5))", [r.id, r.maxPayment, r.approvalAbove, shops, r.days]); await tx.query("insert into tasks (id,agent_id,title,budget) values ($1,$2,$3,$4)", [t, r.id, r.name.trim(), r.budget]);
  await audit(tx, "allowance.created", { budget: r.budget, agent: r.name.trim() }, t);
}
export async function createAgent(db: Db, w: string, r: AgentIn) { const id = randomUUID(), key = token("pex_"); await db.transaction(async (tx) => { await tx.query("select 1 from workspaces where id=$1 for update", [w]); if ((await tx.query("select count(*)::int n from agents where workspace_id=$1", [w])).rows[0].n >= 12) throw new AskError("too_many", "You can have up to 12 agents."); await addAgent(tx, w, { id, key, ...r }); }); return { id, key }; }
export async function newKey(db: Db, w: string, agentId: string) { const key = token("pex_"); return db.transaction(async (tx) => { const a = (await tx.query("update agents set key_hash=$3 where id=$1 and workspace_id=$2 returning id", [agentId, w, hash(key)])).rows[0]; if (!a) throw new AskError("unknown_agent", "No such agent."); const t = (await tx.query("select id from tasks where agent_id=$1 limit 1", [agentId])).rows[0]; await audit(tx, "key.replaced", {}, t?.id); return { key }; }); }
export async function addShop(db: Db, w: string, name: string, publicKey: string) { let pem: string; try { const k = createPublicKey(publicKey.trim()); if (k.asymmetricKeyType !== "ed25519") throw 0; pem = k.export({ type: "spki", format: "pem" }) as string; } catch { throw new AskError("bad_key", "That isn't an Ed25519 public key. The shop can give you one that starts with BEGIN PUBLIC KEY."); } if (!name.trim() || name.length > 40) throw new AskError("bad_name", "Give the shop a name of up to 40 letters."); const id = randomUUID(); await db.query("insert into providers (id,workspace_id,name,public_key) values ($1,$2,$3,$4)", [id, w, name.trim(), pem]); return { id }; }
export async function createWorkspace(db: Db) {
  const ownerKey = token("own_"), w = randomUUID(), shop = randomUUID(), keys: Record<string, string> = {}; const k = generateKeyPairSync("ed25519");
  await db.transaction(async (tx) => {
    await tx.query("insert into workspaces (id,key_hash) values ($1,$2)", [w, hash(ownerKey)]);
    await tx.query("insert into providers (id,workspace_id,name,public_key,sample_key) values ($1,$2,'Sample data shop',$3,$4)", [shop, w, k.publicKey.export({ type: "spki", format: "pem" }), k.privateKey.export({ type: "pkcs8", format: "pem" })]);
    for (const s of SAMPLES) { const id = randomUUID(), key = token("pex_"); await addAgent(tx, w, { id, key, ...s, shops: [shop], days: 7 }); keys[id] = key; }
  });
  return { ownerKey, keys };
}
/** Gives a workspace from an earlier version the sample agents it's missing. */
export async function addSamples(db: Db, w: string) { const keys: Record<string, string> = {}; await db.transaction(async (tx) => { await tx.query("select 1 from workspaces where id=$1 for update", [w]); const have = (await tx.query("select name from agents where workspace_id=$1", [w])).rows.map((a) => a.name); if (have.length >= SAMPLES.length) return; const shop = (await tx.query("select id from providers where workspace_id=$1 and sample_key is not null limit 1", [w])).rows[0]?.id; for (const s of SAMPLES.filter((s) => !have.includes(s.name))) { const id = randomUUID(), key = token("pex_"); await addAgent(tx, w, { id, key, ...s, shops: shop ? [shop] : [], days: 7 }); keys[id] = key; } }); return keys; }
export const ownerOf = async (db: Db, key?: string) => (key ? (await db.query("select id from workspaces where key_hash=$1", [hash(key)])).rows[0]?.id as string | undefined : undefined);
export const agentOf = async (db: Db, key?: string) => (key ? (await db.query("select * from agents where key_hash=$1", [hash(key)])).rows[0] : undefined);
export async function state(db: Db, w: string) {
  const q = async (s: string) => (await db.query(s, [w])).rows;
  const agents = await q("select a.id,a.name,a.role,a.active,a.created_at,p.max_payment,p.approval_above,p.approved_providers,p.expires_at from agents a left join policies p on p.agent_id=a.id where a.workspace_id=$1 order by a.created_at, a.name");
  const tasks = await q("select t.* from tasks t join agents a on a.id=t.agent_id where a.workspace_id=$1 order by t.created_at");
  const providers = await q("select id,name,sample_key is not null as sample from providers where workspace_id=$1");
  const payments = (await q("select p.*, o.item, r.body as receipt, r.received_at from payments p join agents a on a.id=p.agent_id left join orders o on o.invoice=p.invoice left join service_receipts r on r.payment_id=p.id where a.workspace_id=$1 order by p.created_at desc limit 500")).map((p) => ({ ...p, help: p.failure ? explain(p.failure) : null }));
  const events = await q("select e.* from audit_events e join tasks t on t.id=e.task_id join agents a on a.id=t.agent_id where a.workspace_id=$1 order by e.seq desc limit 400");
  const orders = await q("select o.id,o.item,o.amount from orders o join agents a on a.id=o.agent_id where a.workspace_id=$1 and o.invoice is null and o.created_at > now() - interval '10 minutes' order by o.created_at");
  return { agents, tasks, providers, payments, events, orders };
}
export async function setRules(db: Db, w: string, agentId: string, r: AgentIn & { active: boolean }) {
  check(r);
  await db.transaction(async (tx) => {
    const t = (await tx.query("select t.* from tasks t join agents a on a.id=t.agent_id where a.id=$1 and a.workspace_id=$2 for update of t", [agentId, w])).rows[0]; if (!t) throw new AskError("unknown_agent", "No such agent.");
    if (r.budget < BigInt(t.reserved) + BigInt(t.spent)) throw new AskError("bad_rules", "The allowance can't be less than what's already spent or set aside.");
    const shops = (await tx.query("select id from providers where workspace_id=$1 and id = any($2)", [w, r.shops])).rows.map((x) => x.id);
    await tx.query("update tasks set budget=$2 where id=$1", [t.id, r.budget]); await tx.query("update agents set active=$2, name=$3, role=$4 where id=$1", [agentId, r.active, r.name.trim(), r.role.trim()]);
    await tx.query("update policies set max_payment=$2, approval_above=$3, approved_providers=$4, expires_at=now() + make_interval(days => $5) where agent_id=$1", [agentId, r.maxPayment, r.approvalAbove, shops, r.days]);
    await audit(tx, "rules.changed", { budget: r.budget, maxPayment: r.maxPayment, approvalAbove: r.approvalAbove, active: r.active, shops: shops.length }, t.id);
  });
}
