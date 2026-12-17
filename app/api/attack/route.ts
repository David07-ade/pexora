import { getDb } from "@/lib/db"; import { fail, json } from "@/lib/http"; import { openSandbox } from "@/lib/sandbox";
// Hands a visitor a throwaway agent to attack. Their browser then calls the same public endpoints a real agent uses.
export async function POST() { try { return json(await openSandbox(await getDb()), 201); } catch (e) { return fail(e); } }
