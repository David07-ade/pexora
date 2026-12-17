import { json, owner } from "@/lib/http";
// When a payment stalls, the wallet says what it saw, so we can fix it. Connection and channel states only: no keys, no addresses.
export const POST = (req: Request) => owner(async (db, w) => { const b = await req.json(), detail = JSON.stringify({ paymentId: b.paymentId, age: b.age, pay: b.pay, bill: b.bill, you: b.you, shop: b.shop, open: b.open, agent: req.headers.get("user-agent")?.slice(0, 160) }); if (detail.length > 2000) return json({ ok: false }, 400);
  await db.query("insert into wallet_troubles (workspace_id, detail) select $1, $2::jsonb where (select count(*) from wallet_troubles where workspace_id=$1) < 60", [w, detail]); return json({ ok: true }); });
