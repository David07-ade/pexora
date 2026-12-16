// A valid receipt proves who said the work was delivered. It doesn't prove the work was good.
import { createPublicKey, createPrivateKey, sign as edSign, verify as edVerify } from "node:crypto";
import { audit } from "./guard.ts"; import type { Db } from "./schema.ts";
export type Receipt = { receipt_id: string; task_id: string; provider_id: string; payment_hash: string; service: string; output_hash: string; delivered_at: string };
const FIELDS = ["receipt_id", "task_id", "provider_id", "payment_hash", "service", "output_hash", "delivered_at"] as const;
const bytes = (r: Receipt) => Buffer.from("pexora-receipt-v1\n" + JSON.stringify(FIELDS.map((k) => [k, r[k]])));
export const signReceipt = (r: Receipt, privatePem: string) => edSign(null, bytes(r), createPrivateKey(privatePem)).toString("base64");
export async function submitReceipt(db: Db, r: Receipt, signature: string) {
  return db.transaction(async (tx) => {
    const bad = async (reason: string, p?: any) => { await audit(tx, "receipt.rejected", { reason, receipt_id: String(r.receipt_id).slice(0, 80) }, p?.task_id, p?.id); return { ok: false as const, reason }; };
    if (FIELDS.some((k) => typeof r[k] !== "string" || !r[k] || r[k].length > 200)) return bad("The receipt is missing a field.");
    const p = (await tx.query("select * from payments where payment_hash=$1 and status <> 'failed' for update", [r.payment_hash])).rows[0];
    if (!p) return bad("No payment matches this receipt.");
    if (p.task_id !== r.task_id) return bad("The receipt is for a different task.", p);
    if (p.provider_id !== r.provider_id) return bad("The receipt is from a different provider.", p);
    const prov = (await tx.query("select * from providers where id=$1", [r.provider_id])).rows[0];
    let good = false; try { good = !!prov && edVerify(null, bytes(r), createPublicKey(prov.public_key), Buffer.from(signature, "base64")); } catch {}
    if (!good) return bad("The signature doesn't match this provider.", p);
    if (p.status !== "success") return bad("This payment hasn't gone through.", p);
    if ((await tx.query("select 1 from service_receipts where payment_id=$1 or id=$2", [p.id, r.receipt_id])).rows.length) return bad("A receipt was already accepted.", p);
    await tx.query("insert into service_receipts (id,payment_id,body,signature) values ($1,$2,$3,$4)", [r.receipt_id, p.id, JSON.stringify(r), signature]);
    await audit(tx, "receipt.verified", { receipt_id: r.receipt_id, service: r.service, output_hash: r.output_hash }, p.task_id, p.id); return { ok: true as const };
  });
}
