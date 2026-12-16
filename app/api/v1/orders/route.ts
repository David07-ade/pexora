import { agent, json } from "@/lib/http"; import { getOrder, order } from "@/lib/agent-api";
export const POST = (req: Request) => agent(req, async (db, a) => json(await order(db, a, String((await req.json()).item)), 201));
export const GET = (req: Request) => agent(req, async (db, a) => json(await getOrder(db, a, new URL(req.url).searchParams.get("id") ?? "")));
