// Spending Guard and payment lifecycle. The agent only ever reaches requestPayment; nothing here touches a Fiber node.
import { randomUUID } from "node:crypto";
import type { Db, Q } from "./schema.ts";
export const MAX_FEE = 10_000_000n; // 0.1 CKB, reserved with the amount so fees can't break a budget
export type Ask = { taskId: string; providerId: string; amount: bigint; invoice: string; idempotencyKey: string };
export class AskError extends Error { code: string; constructor(code: string, message: string) { super(message); this.code = code; } }
export const audit = (q: Q, kind: string, detail: object, taskId?: string | null, paymentId?: string | null) =>
  q.query("insert into audit_events (task_id, payment_id, kind, detail) values ($1,$2,$3,$4)", [taskId ?? null, paymentId ?? null, kind, JSON.stringify(detail, (_, v) => (typeof v === "bigint" ? v.toString() : v))]);
const ckb = (s: bigint) => `${Number(s) / 1e8} CKB`;

export async function requestPayment(db: Db, agentId: string, ask: Ask, now = new Date()) {
  if (ask.amount <= 0n) throw new AskError("bad_amount", "The amount must be more than zero.");
  return db.transaction(async (tx) => {
    // Locking the agent row makes every check below see the result of the request before it.
    const agent = (await tx.query("select * from agents where id=$1 for update", [agentId])).rows[0];
    if (!agent) throw new AskError("unknown_agent", "This agent isn't registered.");
    const same = (await tx.query("select * from payments where agent_id=$1 and idempotency_key=$2", [agentId, ask.idempotencyKey])).rows[0];
    if (same) {
      if (same.task_id !== ask.taskId || same.provider_id !== ask.providerId || BigInt(same.amount) !== ask.amount || same.invoice !== ask.invoice) throw new AskError("key_reused", "This idempotency key was already used for a different payment.");
      await audit(tx, "payment.duplicate", { by: "idempotency_key" }, same.task_id, same.id); return { payment: same, duplicate: true };
    }
    const paid = (await tx.query("select * from payments where invoice=$1 and status not in ('blocked','failed')", [ask.invoice])).rows[0];
    if (paid) {
      if (paid.agent_id !== agentId) throw new AskError("invoice_taken", "This invoice is already being paid.");
      await audit(tx, "payment.duplicate", { by: "invoice" }, paid.task_id, paid.id); return { payment: paid, duplicate: true };
    }
    const task = (await tx.query("select * from tasks where id=$1 and agent_id=$2 for update", [ask.taskId, agentId])).rows[0];
    if (!task) throw new AskError("unknown_task", "This task doesn't exist for this agent.");
    const p = (await tx.query("select * from policies where agent_id=$1", [agentId])).rows[0];
    const left = BigInt(task.budget) - BigInt(task.reserved) - BigInt(task.spent), need = ask.amount + MAX_FEE;
    const no = !agent.active ? "This agent is paused."
      : !p ? "This agent has no spending rules yet."
      : new Date(p.expires_at) <= now ? "This agent's permission to spend has expired."
      : !p.approved_providers.includes(ask.providerId) ? "This provider isn't on the approved list."
      : ask.amount > BigInt(p.max_payment) ? `${ckb(ask.amount)} is over the ${ckb(BigInt(p.max_payment))} limit for one payment.`
      : need > left ? `${ckb(ask.amount)} plus the fee allowance is more than the ${ckb(left)} left for this task.` : null;
    const ask1st = !no && ask.amount > BigInt(p.approval_above);
    const decision = no ? "rejected" : ask1st ? "needs_approval" : "approved";
    const reason = no ?? (ask1st ? `Payments over ${ckb(BigInt(p.approval_above))} need your approval.` : "Within every limit.");
    const id = randomUUID();
    const payment = (await tx.query("insert into payments (id,task_id,agent_id,provider_id,amount,max_fee,invoice,idempotency_key,decision,reason,status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *",
      [id, ask.taskId, agentId, ask.providerId, ask.amount, MAX_FEE, ask.invoice, ask.idempotencyKey, decision, reason, no ? "blocked" : ask1st ? "waiting" : "queued"])).rows[0];
    if (!no) await tx.query("update tasks set reserved = reserved + $2 where id=$1", [ask.taskId, need]);
    await audit(tx, "payment.requested", { amount: ask.amount, provider: ask.providerId }, ask.taskId, id);
    await audit(tx, `policy.${decision}`, { reason }, ask.taskId, id);
    return { payment, duplicate: false };
  });
}

const NEXT: Record<string, string[]> = { waiting: ["queued", "blocked"], queued: ["sending"], sending: ["inflight", "success", "failed"], inflight: ["success", "failed"] };
export type Report = { paymentHash?: string; fee?: bigint; failure?: string };
/** Moves a payment forward. Repeats and late reports are ignored, so a final state can never change. */
export async function advance(db: Db, paymentId: string, to: string, r: Report = {}, workspaceId?: string) {
  return db.transaction(async (tx) => {
    const p = (await tx.query("select p.* from payments p join agents a on a.id=p.agent_id where p.id=$1 and ($2::text is null or a.workspace_id=$2) for update of p", [paymentId, workspaceId ?? null])).rows[0];
    if (!p) throw new AskError("unknown_payment", "No such payment.");
    if (!NEXT[p.status]?.includes(to)) return { payment: p, changed: false };
    if (r.fee !== undefined && r.fee > BigInt(p.max_fee)) throw new AskError("fee_too_high", "The reported fee is above what was allowed.");
    const held = BigInt(p.amount) + BigInt(p.max_fee);
    if (to === "success") await tx.query("update tasks set reserved = reserved - $2, spent = spent + $3 where id=$1", [p.task_id, held, BigInt(p.amount) + (r.fee ?? 0n)]);
    if (to === "failed" || to === "blocked") await tx.query("update tasks set reserved = reserved - $2 where id=$1", [p.task_id, held]);
    const payment = (await tx.query("update payments set status=$2, payment_hash=coalesce(payment_hash,$3), fee=coalesce($4,fee), failure=coalesce($5,failure), updated_at=now() where id=$1 returning *", [paymentId, to, r.paymentHash ?? null, r.fee ?? null, r.failure ?? null])).rows[0];
    await audit(tx, `payment.${to}`, r, p.task_id, p.id); return { payment, changed: true };
  });
}

/** Plain-language failure. "Safe to retry" is only ever said when Fiber itself reported the payment as failed. */
export function explain(raw: string) {
  const s = raw.toLowerCase();
  if (/cancelled the bill/.test(s)) return { title: "It took too long, so it was called off", next: "The shop cancelled the bill, so it can't be paid later. Nothing was spent. You can buy it again." };
  if (/insufficient balance|max outbound liquidity/.test(s)) return { title: "Your channel can't send that much", next: "Add funds to your channel, or pay a smaller amount." };
  if (/no path|build route|route/.test(s)) return { title: "No route to this provider", next: "The network had no path with enough money in it. Try again in a few minutes." };
  if (/temporary.?channel.?failure/.test(s)) return { title: "A channel on the route was short of funds", next: "Fiber gave up on this payment, so it's safe to try again." };
  if (/invoice.*expired|expired/.test(s)) return { title: "The invoice ran out of time", next: "Ask the provider for a new invoice." };
  return { title: "The payment failed", next: "No money left your channel. Check the details before trying again." };
}
