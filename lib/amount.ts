/** "2" or "0.5" CKB to shannons, or null. Never goes through a float. */
export const toShannons = (v: unknown) => { const m = /^(\d{1,9})(?:\.(\d{1,8}))?$/.exec(String(v ?? "").trim()); return m ? BigInt(m[1]) * 100_000_000n + BigInt((m[2] ?? "").padEnd(8, "0")) : null; };
