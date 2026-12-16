import { json, owner } from "@/lib/http"; import { state } from "@/lib/workspace";
export const GET = () => owner(async (db, w) => json(await state(db, w)));
