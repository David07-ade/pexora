// The allowance note: a banknote engraved with rosettes. The curves are computed, so every note's pattern comes from its serial.
const P = (f: (t: number) => [number, number], n = 720) => { let d = ""; for (let i = 0; i <= n; i++) { const [x, y] = f((i / n) * Math.PI * 2); d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); } return d + "Z"; };
export function Rosette({ r = 120, petals = 12, rings = 9, depth = 0.16 }: { r?: number; petals?: number; rings?: number; depth?: number }) {
  return <g fill="none" stroke="currentColor" strokeWidth=".7">{Array.from({ length: rings }, (_, k) => <path key={k} opacity={0.35 + (0.6 * k) / rings} d={P((t) => { const s = 0.3 + (0.7 * (k + 1)) / rings, q = r * s * (1 + depth * Math.cos(petals * t + k * 0.42) + 0.035 * Math.sin(petals * 2 * t + k * 0.2)); return [q * Math.cos(t), q * Math.sin(t)]; })} />)}</g>;
}
const waves = Array.from({ length: 15 }, (_, k) => { let d = ""; for (let x = 0; x <= 640; x += 5) d += (x ? "L" : "M") + x + " " + (150 + 108 * Math.sin(x / 62 + k * 0.21) * Math.cos(x / 205) + (k - 7) * 7).toFixed(1); return d; });
export default function Note({ left, total, name, serial, stamp }: { left: string; total: string; name: string; serial: string; stamp?: { text: string; tone: "go" | "stop" | "ask" } | null }) {
  const n = [...serial].reduce((a, c) => a + c.charCodeAt(0), 0);
  return <div className="note" role="img" aria-label={`${left} of ${total} CKB left for ${name}`}>
    <svg viewBox="0 0 640 300" aria-hidden><g className="n-wave" fill="none" stroke="currentColor" strokeWidth=".7">{waves.map((d, i) => <path key={i} d={d} opacity={0.2 + (i % 5) * 0.07} />)}</g><g className="n-rose" transform="translate(508 176)"><Rosette r={88} petals={9 + (n % 6)} rings={16} /></g><g className="n-rose2" transform="translate(44 256)"><Rosette r={70} petals={7 + (n % 5)} rings={7} /></g></svg>
    <span className="n-serial">{serial}</span><span className="n-name">{name}</span>
    <strong className={"n-left" + (left.length > 3 ? " long" : "")}>{left}</strong><span className="n-unit">CKB left of {total}</span>
    {stamp && <b key={stamp.text + left + serial} className={"stamp " + stamp.tone + (stamp.text.length > 9 ? " wordy" : "")}>{stamp.text}</b>}
  </div>;
}
