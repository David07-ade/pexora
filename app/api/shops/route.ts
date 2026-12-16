import { json, owner } from "@/lib/http"; import { addShop } from "@/lib/workspace";
export const POST = (req: Request) => owner(async (db, w) => { const b = await req.json(); return json(await addShop(db, w, String(b.name ?? ""), String(b.publicKey ?? "").slice(0, 2000)), 201); });
