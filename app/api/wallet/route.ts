import { json, owner } from "@/lib/http"; import { advance } from "@/lib/guard";
// The owner's browser wallet reports here. It can move its own payments forward, never approve one.
const ALLOWED = new Set(["sending", "inflight", "success", "failed"]);
export const POST = (req: Request) => owner(async (db, w) => { const b = await req.json(); if (!ALLOWED.has(b.status)) return json({ message: "Unknown status." }, 400); if (b.paymentHash != null && !/^0x[0-9a-f]{64}$/.test(b.paymentHash)) return json({ message: "Bad payment hash." }, 400);
  return json(await advance(db, String(b.paymentId), b.status, { paymentHash: b.paymentHash, fee: b.fee == null ? undefined : BigInt(b.fee), failure: b.failure ? String(b.failure).slice(0, 500) : undefined }, w)); });
