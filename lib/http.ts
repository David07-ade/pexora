import { cookies } from "next/headers"; import { getDb } from "./db.ts"; import { AskError } from "./guard.ts"; import { ownerOf } from "./workspace.ts"; import type { Db } from "./schema.ts";
export const COOKIE = "pexora_owner";
export const json = (b: unknown, status = 200) => new Response(JSON.stringify(b, (_, v) => (typeof v === "bigint" ? v.toString() : v)), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const fail = (e: unknown) => { if (e instanceof AskError) return json({ error: e.code, message: e.message }, e.code.startsWith("unknown") ? 404 : 409); console.error(e); return json({ error: "server", message: "Something went wrong on our side. Nothing was paid." }, 500); };
export async function owner(fn: (db: Db, w: string) => Promise<Response>) { try { const db = await getDb(); const w = await ownerOf(db, (await cookies()).get(COOKIE)?.value); return w ? await fn(db, w) : json({ error: "no_workspace", message: "Open your allowance first." }, 401); } catch (e) { return fail(e); } }
/** "2", "0.5" CKB to shannons, or null. Never goes through a float. */
export const toShannons = (v: unknown) => { const m = /^(\d{1,9})(?:\.(\d{1,8}))?$/.exec(String(v ?? "").trim()); return m ? BigInt(m[1]) * 100_000_000n + BigInt((m[2] ?? "").padEnd(8, "0")) : null; };
