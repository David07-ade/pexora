"use client"; import { useState } from "react"; import Note from "./Note";
// A pretend round of the real rules, so visitors can feel them before opening a wallet.
type Row = { id: number; text: string; why: string; tone: "go" | "stop" | "ask"; amt: number };
const MAX = 5, ASK = 3, TOTAL = 20; const f = (n: number) => String(+n.toFixed(1));
export default function Play() {
  const [amt, setAmt] = useState(6), [left, setLeft] = useState(TOTAL), [rows, setRows] = useState<Row[]>([]), [stamp, setStamp] = useState<{ text: string; tone: Row["tone"] } | null>(null);
  const push = (r: Omit<Row, "id">) => { setRows((x) => [{ ...r, id: Date.now() }, ...x].slice(0, 3)); setStamp({ text: r.text, tone: r.tone }); };
  const ask = () => { if (amt > MAX) push({ amt, text: "Blocked", why: `Over the ${MAX} CKB limit`, tone: "stop" }); else if (amt > left) push({ amt, text: "Blocked", why: `Only ${f(left)} CKB left`, tone: "stop" }); else if (amt > ASK) push({ amt, text: "Asks you first", why: `Over ${ASK} CKB`, tone: "ask" }); else { setLeft((l) => +(l - amt).toFixed(1)); push({ amt, text: "Paid", why: "Within every limit", tone: "go" }); } };
  const allow = (r: Row) => { if (r.amt > left) return; setLeft((l) => +(l - r.amt).toFixed(1)); setRows((x) => x.map((y) => (y.id === r.id ? { ...y, text: "Paid", why: "You approved it", tone: "go" } : y))); setStamp({ text: "Paid", tone: "go" }); };
  return <div className="play">
    <Note left={f(left)} total={String(TOTAL)} name="Research agent" serial="PX 2082 7714" stamp={stamp} />
    <div className="play-bar"><label htmlFor="amt">You be the agent. Ask for <output>{f(amt)} CKB</output></label>
      <input id="amt" type="range" min="1" max="10" step="1" value={amt} onChange={(e) => setAmt(+e.target.value)} /><button className="btn" onClick={ask}>Ask to pay</button></div>
    <ul className="play-log" aria-live="polite">{rows.length ? rows.map((r) => <li key={r.id} className={r.tone}><span>{f(r.amt)} CKB</span><b>{r.text}</b><em>{r.why}</em>{r.tone === "ask" && <button className="link" onClick={() => allow(r)}>Approve</button>}</li>) : <li className="empty">Try 6. Then try 2.</li>}</ul>
  </div>;
}
