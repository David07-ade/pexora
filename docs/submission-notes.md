# CKBoost answers: notes to write from

The form says **"Do not submit unedited AI generated content."** These are facts and points, not finished answers. Write each one in your own words, the way you'd explain it to a friend.

**1. Team update:** N/A if you're solo.

**2. Team name:** Pexora, or N/A.

**3. Project overview**
- What: an allowance for AI agents. Who: people who let an agent buy things. They can set limits, approve big payments, and see proof.
- Add why YOU wanted this. That's the part only you can write.

**4. Problem**
- Agents can buy things now, but they need a way to pay, and that often means a whole wallet or card.
- What goes wrong: overspending, paying twice after a timeout, paying for something that never arrives.
- 42% of people would let an AI agent spend no more than $100, and 22% wouldn't allow any payment at all. Ping Identity, 11,000 people in 12 countries, October 2026: https://press.pingidentity.com/2026-10-06-Ping-Identity-Survey-Finds-AI-Trust-Changes-When-Assistance-Turns-to-Action
- Today: people watch the agent, use prepaid cards, or don't let it pay.

**5. Value (one or two sentences):** your agent can get on with the job, and it can never spend more than you said or pay the same bill twice.

**6. Audience**
- First: freelancers, researchers and small business owners who already use agents and pay for data or tools.
- Not for: people who don't use agents, big companies with finance teams, anyone wanting an AI to pick investments.

**7. Market**
- What people want before they trust AI shopping: spending caps 30%, instant revocation 29%, easy cancellation 28%. Checkout.com, June 2026: https://www.checkout.com/newsroom/consumer-demand-for-ai-shopping-is-forming-fast-but-trust-for-agentic-commerce-is-still-catching-up
- Forecasts for AI shopping by 2030 disagree hugely, from hundreds of billions to trillions, because each counts different things. Say that honestly.
- For TAM, SAM and SOM, count people, not trillions. Example sum, with YOUR numbers: people paying for an AI agent × share who'd let it buy things × $5 a month. Say which numbers are guesses.

**8. Competitors**
- Coinbase Agentic Wallets (since February 2026) has limits per payment and per session. Skyfire, Payman and card companies are in this space too.
- Different here: we never hold the money, and we show paid and delivered separately with a signed receipt.
- Be honest: big companies could add receipts. Our edge would be shops that already sign them.

**9. Product-market fit**
- Assumption: people who try a small allowance raise it. Measure: allowances topped up in week 4, not sign-ups.

**10. Validation: needs you, today.**
- Send https://pexora-app.vercel.app to 3 to 5 people. Ask: "What did you think it did?", "Where did you get stuck?", "Would you give an agent $10 through this?" Write down what they really say, including the bad parts. Don't invent this.
- You can also report our own testing: we killed the browser mid-payment six times, and nothing was paid twice or lost (three runs: all six went through, then five with one failing safely, then all six again after we fixed how the wallet reconnects), and 20 requests at once couldn't overspend.

**11. Getting users**
- The home page lets anyone play the agent straight away. There's no sign-up, and the test wallet opens in seconds, because its channel was opened ahead of time (the README explains how).
- First users: people sharing agent projects on X, in agent builder groups, and in the CKB community.

**12. Revenue**
- Idea: free for one agent, about $5 a month for more agents and history. Maybe a small fee to shops for verified receipts.
- Main costs are hosting and the database. Both are on free plans now. No token needed.

**13. How we use Fiber:** see "How it works" and "Why Fiber" in the README.

**14. What works, what's a sample, what's next**
- Use the "real and sample" table in the README word for word. Judges asked for this.
- Works now: several agents with their own limits, approvals, a sample shop with six items, payment history with search and export, a permanent activity record, and a connector (MCP) so an assistant like Claude can shop within its allowance.
- Our automated test plays the assistant through that connector: it ordered, paid and got its file, and was refused when it overspent or paid twice. Only say you used Claude itself once you have tried it.
- Next: fund from a normal wallet, stablecoins, and real shops.

- Point judges to https://pexora-app.vercel.app/judges (six live attacks, the nine criteria, the rules) and https://pexora-app.vercel.app/proof (real test payments they can recompute). These make good test instructions too.

**15. Risks**
- Safety: test keys sit in the browser. A stolen agent key can only ask, within your limits.
- Law: not holding money helps, but rules differ by country. Get legal advice before real money.
- Trust: a signed receipt doesn't prove quality.
- Fiber is young. We hit a jammed channel and built a way to recover.
