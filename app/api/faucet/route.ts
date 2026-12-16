import { json, owner } from "@/lib/http";
// Free test coins from the public Nervos faucet, so nobody has to leave the page to try Pexora.
export const POST = (req: Request) => owner(async () => { const { address } = await req.json(); if (!/^ckt1[0-9a-z]{80,120}$/.test(String(address))) return json({ message: "Not a testnet address." }, 400);
  const r = await fetch("https://faucet-api.nervos.org/claim_events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ claim_event: { address_hash: address, amount: "10000" } }), signal: AbortSignal.timeout(20000) }).catch(() => null);
  return r?.ok ? json({ ok: true }) : json({ message: "The test coin faucet is busy. Try again in a minute." }, 502); });
