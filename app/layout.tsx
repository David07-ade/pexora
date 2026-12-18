import "./globals.css"; import type { Metadata } from "next"; import { Bodoni_Moda, Hanken_Grotesk } from "next/font/google";
const display = Bodoni_Moda({ subsets: ["latin"], variable: "--display", style: ["normal", "italic"] });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--body" });
export const metadata: Metadata = { title: "Pexora: an allowance for your AI agent", description: "Give your AI agent an allowance, not your wallet. Set limits, approve the big payments, and get signed proof of what it bought.", icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] } };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${display.variable} ${body.variable}`}><body>{children}</body></html>; }
