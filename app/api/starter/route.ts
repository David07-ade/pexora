import { json, owner } from "@/lib/http"; import { takeStarter } from "@/lib/starter";
// Hands a new visitor a test wallet whose payment channel is already open. Testnet coins only.
export const POST = () => owner(async (db, w) => json({ wallet: await takeStarter(db, w) }));
