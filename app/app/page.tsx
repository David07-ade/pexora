import Lamp from "@/components/Lamp"; import Desk from "@/components/Desk"; import { Rosette } from "@/components/Note";
export const metadata = { title: "Your allowance | Pexora" };
export default function Page() { return <><Lamp quiet /><header className="top"><a href="/" className="brand"><svg viewBox="-30 -30 60 60" aria-hidden><Rosette r={22} petals={8} rings={4} /></svg>Pexora</a><span className="testing">Test coins only</span></header><main className="desk"><Desk /></main></>; }
