import { json, owner } from "@/lib/http"; import { advance } from "@/lib/guard";
export const POST = (req: Request) => owner(async (db, w) => { const b = await req.json(); return json(await advance(db, String(b.paymentId), b.approve === true ? "queued" : "blocked", {}, w)); });
