// The name, engraved the way a banknote is: fine wavy lines, cut to the shape of the letters.
const lines = Array.from({ length: 46 }, (_, k) => { let d = ""; for (let x = 0; x <= 1200; x += 12) d += (x ? "L" : "M") + x + " " + (k * 7 - 12 + 9 * Math.sin(x / 70 + k * 0.16) + 5 * Math.sin(x / 31 - k * 0.1)).toFixed(1); return d; });
export default function SiteFooter() {
  return <footer className="foot2"><svg viewBox="0 0 1200 300" className="wordmark" role="img" aria-label="Pexora"><defs><clipPath id="word"><text x="-8" y="232" textLength="1200" lengthAdjust="spacingAndGlyphs">Pexora</text></clipPath></defs><g clipPath="url(#word)"><rect width="1200" height="300" />{lines.map((d, i) => <path key={i} d={d} />)}</g></svg>
    <div className="foot"><div className="foot-brand"><p>An allowance for your AI agent, paid over Fiber Network. Test version, free test coins only.</p></div>
      <nav aria-label="Product"><b>Product</b><a href="/app">Overview</a><a href="/app/agents">Agents</a><a href="/app/shops">Shop</a><a href="/app/payments">Payments</a><a href="/app/wallet">Wallet</a></nav>
      <nav aria-label="Judges"><b>Judges</b><a href="/judges">Attack it</a><a href="/judges#walk">Try it for real</a><a href="/proof">Check our numbers</a><a href="/app/connect">Connect an agent</a></nav>
      <nav aria-label="Learn"><b>Learn</b><a href="/#how">How it works</a><a href="/#compare">How it compares</a><a href="/#uses">Who it's for</a><a href="/#faq">Questions</a></nav>
      <nav aria-label="Built on"><b>Built on</b><a href="https://www.fiber.world">Fiber Network</a><a href="https://www.nervos.org">Nervos CKB</a><a href="https://testnet.explorer.nervos.org">Testnet explorer</a></nav></div></footer>;
}
