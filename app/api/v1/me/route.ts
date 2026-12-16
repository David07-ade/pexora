import { agent, json } from "@/lib/http"; import { allowance } from "@/lib/agent-api"; import { CATALOGUE } from "@/lib/catalogue";
export const GET = (req: Request) => agent(req, async (db, a) => json({ ...(await allowance(db, a)), sample_shop_items: CATALOGUE }));
