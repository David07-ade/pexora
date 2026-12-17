import type { Metadata } from "next"; import Lamp from "@/components/Lamp"; import SiteNav from "@/components/SiteNav"; import SiteFooter from "@/components/SiteFooter"; import Attacks from "@/components/Attacks"; import Judges from "@/components/Judges";
export const metadata: Metadata = { title: "For judges: Pexora", description: "Attack Pexora live, then see where it meets each judging criterion and rule." };
const criteria: [string, string, string, string][] = [
  ["Functional completeness", "Everything in the menu works with real test payments: limits, approvals, buying, delivery, several agents, search, export and the AI connector.", "/app", "Open the app"],
  ["User flow and experience", "There's no sign-up and nothing to install. You land on the dashboard, the wallet sets itself up, and a blocked payment says why.", "/app/shops", "Buy something"],
  ["Relevance to Fiber and CKB", "The owner's wallet is a full Fiber node in their browser. Invoices, payment hashes, routing through a public node and dry runs all do real work here.", "/app/wallet", "See the wallet"],
  ["Technical soundness", "Budgets are locked and reserved in one step, finished payments can't change, the history can't be edited, and every receipt is signed.", "/proof", "Check the numbers"],
  ["User friendliness", "Plain words instead of error codes, phone and computer, light and dark, and every menu works from the keyboard.", "/app/payments", "Read a payment"],
  ["Market viability", "For freelancers, researchers and small shops whose agents already buy things. In a June 2026 Checkout.com survey, 30% said a spending cap would help them trust an AI to buy.", "https://www.checkout.com/newsroom/consumer-demand-for-ai-shopping-is-forming-fast-but-trust-for-agentic-commerce-is-still-catching-up", "Read the survey"],
  ["Documentation quality", "The README covers how it works, what's real, what's a sample, the limits we know about, and how to run every test.", "/#how", "Start with the map"],
  ["Practical usefulness", "One line connects Claude or your own agent, and it can shop inside an allowance straight away.", "/app/connect", "Connect an agent"],
  ["Potential to grow", "Next come funding from an everyday wallet, stablecoins, and real shops. Shops can already send signed receipts through an open endpoint.", "/app/connect", "Plug in an agent"] ];
const rules: [string, string, string][] = [
  ["A user-facing product, not infrastructure", "app/app, components/app", "Eight screens for the person whose money it is. The agent only gets a key."],
  ["Built on Fiber Network", "wallet/node.js", "Runs fiber-js in the browser, opens the channel, writes invoices, pays, and waits for settlement."],
  ["A working demo, not a proposal", "live.mjs", "Goes through the whole product as a new visitor, with real payments, on this site."],
  ["A hosted interface", "pexora-app.vercel.app", "This site. The wallet and the sample shop run in your tab."],
  ["Say what's working and what's mocked", "README.md", "A table of what's real and what's a sample. It's also at the bottom of this page."],
  ["Explain how Fiber is used", "README.md", "Each Fiber feature, and what Pexora uses it for."],
  ["A new project", "git history", "The first commit is from this hackathon, and nothing was carried over."] ];
export default function Page() {
  return <div className="pg"><Lamp /><SiteNav /><main><Attacks />
    <section className="dark"><div className="split-top"><h2>Where to look, for each criterion.</h2><p>All nine from the hackathon page, in their order. Each one links to something you can open or run.</p></div><ol className="crit">{criteria.map(([t, d, h, c]) => <li key={t}><h3>{t}</h3><p>{d}</p><a className="link" href={h}>{c}</a></li>)}</ol></section>
    <section><div className="split-top"><h2>Every rule, and the file that meets it.</h2><p>The code is the source of truth, so each requirement points at the part that does the job.</p></div><div className="ruled">{rules.map(([a, b, c]) => <div key={a}><strong>{a}</strong><code>{b}</code><p>{c}</p></div>)}</div></section>
    <section className="dark" id="walk"><div className="split-top"><h2>Now with real payments.</h2><p>Six things to try with a real wallet. The first one takes up to three minutes, and the rest take about two in total.</p></div><Judges /></section>
  </main><SiteFooter /></div>;
}
