import { agent, json } from "@/lib/http"; import { getPayment, pay } from "@/lib/agent-api";
// The only door to money an agent has. It can ask; it can't approve, pay or change a limit.
export const POST = (req: Request) => agent(req, async (db, a) => { const r = await pay(db, a, await req.json().catch(() => null)); return json(r, r.duplicate ? 200 : 201); });
export const GET = (req: Request) => agent(req, async (db, a) => json(await getPayment(db, a, new URL(req.url).searchParams.get("id") ?? "")));
