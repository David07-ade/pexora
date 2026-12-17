"use client"; import { useEffect, useState } from "react"; import { usePathname } from "next/navigation"; import { Rosette } from "./Note"; import walletFile from "@/lib/wallet-file.json";
const LINKS: [string, string][] = [["/judges", "Judges"], ["/proof", "Proof"], ["/#how", "How it works"], ["/#compare", "Compare"], ["/#faq", "Questions"]];
export default function SiteNav() {
  const path = usePathname(), [on, setOn] = useState(""), [open, setOpen] = useState(false);
  useEffect(() => { if (path !== "/") return; const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(e.target.id); }), { rootMargin: "-45% 0px -50% 0px" }); document.querySelectorAll("main>section").forEach((e) => o.observe(e)); return () => o.disconnect(); }, [path]);
  // Most visitors open the app next, so the wallet program downloads quietly while they read. Skipped when someone is saving data.
  useEffect(() => { const c = (navigator as any).connection; if (c?.saveData || /2g/.test(c?.effectiveType ?? "")) return; const t = setTimeout(() => { for (const u of [walletFile.url, walletFile.wasm]) fetch(u, { priority: "low" } as RequestInit).then((r) => r.arrayBuffer()).catch(() => {}); }, 2500); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  return <header className={open ? "top sticky open" : "top sticky"}><a href="/" className="brand"><svg viewBox="-30 -30 60 60" aria-hidden><Rosette r={24} petals={8} rings={4} /></svg>Pexora</a>
    <nav id="site-menu" aria-label="Main">{LINKS.map(([h, t]) => <a key={h} href={h} aria-current={path === h ? "page" : path === "/" && h === "/#" + on ? "true" : undefined} onClick={() => setOpen(false)}>{t}</a>)}<a className="btn menu-open" href="/app">Open Pexora</a></nav><div className="top-end"><a className="btn small" href="/app">Open Pexora</a><button className="menu-btn" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}><i />{open ? "Close" : "Menu"}</button></div></header>;
}
