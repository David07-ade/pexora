"use client"; import { useEffect, useRef } from "react";
// The UV lamp: fibres are always in the paper, and show up where you point.
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const TONES = ["var(--green)", "var(--red)", "var(--blue)"];
const fibres = Array.from({ length: 150 }, (_, i) => { const x = rnd() * 1600, y = rnd() * 1000, a = rnd() * 6.28, l = 16 + rnd() * 30, b = (rnd() - 0.5) * 30; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; return { d: `M${x.toFixed(0)} ${y.toFixed(0)}Q${((x + x2) / 2 + b).toFixed(0)} ${((y + y2) / 2 - b).toFixed(0)} ${x2.toFixed(0)} ${y2.toFixed(0)}`, c: TONES[i % 3] }; });
export default function Lamp({ quiet = false }: { quiet?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { let x = innerWidth * 0.72, y = innerHeight * 0.4, cx = x, cy = y, id = 0; const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = () => { cx += (x - cx) * 0.14; cy += (y - cy) * 0.14; el.current?.style.setProperty("--x", cx + "px"); el.current?.style.setProperty("--y", cy + "px"); id = Math.abs(x - cx) + Math.abs(y - cy) > 0.4 ? requestAnimationFrame(draw) : 0; };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (still) { cx = x; cy = y; } if (!id) id = requestAnimationFrame(draw); };
    draw(); addEventListener("pointermove", move, { passive: true }); return () => { removeEventListener("pointermove", move); cancelAnimationFrame(id); }; }, []);
  const svg = <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">{fibres.map((f, i) => <path key={i} d={f.d} stroke={f.c} />)}</svg>;
  return <div ref={el} className={quiet ? "lamp quiet" : "lamp"} aria-hidden><div className="glow" /><div className="dim">{svg}</div><div className="lit">{svg}</div></div>;
}
