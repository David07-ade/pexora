import Lamp from "@/components/Lamp"; import Play from "@/components/Play"; import { Rosette } from "@/components/Note";
const flow = [["Your agent asks", "It says what it wants to buy, from whom, and how much. Asking is all it can do."], ["Pexora checks", "Is the shop approved? Is it under the limit? Is there money left? Has this bill been paid already?"], ["Your wallet pays", "The payment leaves from your own browser over Fiber. We never hold your money."], ["The shop signs", "It sends a signed receipt, and Pexora ties that receipt to the exact payment."]];
export default function Home() {
  return <><Lamp /><header className="top"><a href="/" className="brand"><svg viewBox="-30 -30 60 60" aria-hidden><Rosette r={22} petals={8} rings={4} /></svg>Pexora</a><nav><a href="#how">How it works</a><a href="#limits">What it can't do</a><a className="btn small" href="/app">Open Pexora</a></nav></header>
    <main>
      <section className="hero"><div><h1>Give your AI agent an allowance, not your wallet.</h1><p>Your agent can buy data, tools and answers by itself. You decide how much, from whom, and when it has to ask you first.</p><div className="row"><a className="btn" href="/app">Set up an allowance</a><a className="link" href="#how">See how it works</a></div></div><Play /></section>
      <section className="three"><h2>Three things you get back.</h2>
        <article><h3>Control</h3><p>A limit for each payment, a total for each job, a list of shops it may use, and a date when it all stops.</p></article>
        <article><h3>The full story</h3><p>When a payment fails, you see why in plain words, and whether it's safe to try again. The same bill is never paid twice.</p></article>
        <article><h3>Proof</h3><p>Paid and delivered are two different things, so Pexora shows both. If the shop took the money and sent nothing, you'll see it.</p></article></section>
      <section className="how" id="how"><h2>One purchase, from ask to receipt.</h2><ol>{flow.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol></section>
      <section className="fact"><p className="big">2.0 seconds</p><p>That's how long our first real payment took on the Fiber test network: 2 CKB from an agent to a shop, with a fee of 0.01 CKB. A card payment that small would cost more in fees than the thing you bought.</p></section>
      <section className="limits" id="limits"><h2>What it can't do.</h2><ul><li>A receipt proves the shop says it delivered. It can't prove the work was good.</li><li>Your wallet runs in your browser, so payments wait while the tab is closed.</li><li>This is a test version. It uses free test coins, not real money.</li></ul></section>
      <section className="last"><h2>Set the limits. Let it work.</h2><a className="btn" href="/app">Open Pexora</a></section>
    </main><footer>Pexora runs on Fiber Network and Nervos CKB testnet.</footer></>;
}
