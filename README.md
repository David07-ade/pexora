# Pexora

**Give your AI agent an allowance, not your wallet.**

Live: https://pexora-app.vercel.app (free test coins, nothing to install, the wallet opens in seconds)

AI agents can now buy data, tools and answers by themselves. Today that usually means handing over a wallet or a card and hoping. With Pexora you set what the agent can spend, approve the big payments, and see signed proof of what you paid for. Payments travel over [Fiber Network](https://www.fiber.world) on Nervos CKB.

## What you can do

- **Set limits:** a total allowance, the most it can pay at once, which shops it may use, and when it all expires. Pause it any time.
- **Approve big payments:** anything over your line waits for your yes.
- **See the full story:** every payment has a timeline, and failures are explained in plain words.
- **Never pay a bill twice:** the same request or the same bill returns the first payment.
- **Run several agents:** each has its own allowance, limits, shops and key.
- **Look back:** charts, search, filters, a CSV export, and a permanent activity record.
- **Connect a real assistant:** one line lets Claude, or your own code, shop with an allowance.
- **Know if it arrived:** "paid" and "delivered" are shown separately, and each delivery needs a receipt the shop has signed.

## How it works

```mermaid
sequenceDiagram
    participant A as AI agent
    participant P as Pexora
    participant W as Your wallet in your browser
    participant F as Fiber Network
    participant S as Shop
    A->>S: Asks for a bill
    S-->>A: Fiber invoice
    A->>P: May I pay this?
    P->>P: Checks limits, shop, budget and duplicates, then sets the money aside
    Note over P,W: Over your line? It waits for your approval
    W->>P: Picks up the approved payment
    W->>F: Pays the invoice
    F->>S: Payment arrives through a public node
    W->>P: Reports the result and the fee
    S->>P: Signed receipt for that exact payment
```

**The agent can only ask.** Its key reaches one endpoint. It can't approve, pay, change a limit, or see your wallet.

**We never hold your money.** Your Fiber node runs inside your browser tab with the official `@nervosnetwork/fiber-js`. Only your browser has the keys.

**The first wallet comes ready-made.** Opening a Fiber channel needs real blockchain transactions, which take two to three minutes. So visitors don't wait, we open channels on testnet ahead of time and hand each one to a new visitor, once. Our copy of its keys is wiped in the same database transaction. If none are left, or you choose "Start fresh" on the Wallet page, the wallet is made entirely in your browser instead. With real money, it would always be made by you.

**Money and delivery are two separate facts.** A payment can succeed while nothing arrives, and Pexora shows that instead of one "completed" tick.

## Why Fiber

Agents buy small things often. Our first real payment moved 2 CKB in 2.0 seconds for a fee of 0.01 CKB, with no blockchain transaction per purchase. Fiber also gives us one payment per invoice, routing through nodes we don't control, and a full node that runs in a browser, which is what lets this work without us holding funds.

| Fiber feature | What Pexora uses it for |
| --- | --- |
| Browser node (fiber-js 0.10.1) | The owner's wallet, with no install and no custody |
| Invoices and payment hashes | Tie each approval and each receipt to one exact payment |
| Trampoline routing through a public node | Pay a shop you have no channel with |
| Payment states and errors | Plain-language tracking, and no retry until Fiber says it failed |
| `dry_run` payments | Show "Ready" only when a route really works |

## What is real, and what is a sample

| Real | Sample |
| --- | --- |
| Every payment, channel and fee, on Fiber testnet | The shop. It's ours, runs in your tab, and delivers small made-up files. The receipt signs the exact file you can open |
| The spending rules, approvals, duplicate protection and history | The first three agents. You can play them yourself, or connect a real assistant, which uses exactly the same endpoints |
| Receipt signatures (Ed25519) and their checks | The coins. They're free test coins with no value, and your first channel was opened by us ahead of time |

**Known limits**
- Payments wait while the tab is closed.
- A signed receipt proves the shop says it delivered, not that the work was good.
- Test keys are stored in the browser's local storage. Real money would need an external wallet to fund the channel, which Fiber supports.

## Fixes we made to the Fiber library

`wallet/build.mjs` changes `@nervosnetwork/fiber-js` 0.10.1 while it bundles it:
- **Missed disconnects.** If a connection closes while the node is waiting for a message, the waiting read is never told, so the node believes it's still connected. On phones this left payments sending forever. We wake the reader, and the wallet reconnects.
- **Loading.** The 12 MB program is served as a real `.wasm` file and compiled once for both nodes, instead of being unpacked from text by each one.

`test/sleepy.mjs` silences the connections the way a sleeping phone does, and also kills the wallet program, then checks that the payments still finish.

**A slow download has a backup.** The wallet program is 5.5 MB, and some connections to our host crawl while others are fast. If ours looks set to take over 10 seconds more, the browser also fetches the same program from the public copy of fiber-js on jsDelivr, checks its SHA-256 against the one we built with, and uses whichever finishes first (`test/crawl.mjs`).

**Coming back after a killed tab.** The public node can hold a killed tab's old connection and refuse the same wallet until it lets go. If nothing is unfinished, Pexora parks that wallet and opens another, which took about 20 seconds in our tests. If a payment or a bill is unfinished, it keeps the same wallet and waits instead, which took 43 to 96 seconds. Only one tab runs the wallet at a time, and the newest one takes over. `test/return.mjs --wait` checks all of this.

**A stalled payment can't hold up the next one.** If a payment to the sample shop isn't done after 40 seconds, the shop's node cancels the bill, so it can't be paid later. Only then is the payment marked as failed and its money returned to the allowance. `test/stuck.mjs` cuts the network in the middle of a payment, and `test/queue.mjs` starts with an old stuck payment in front. After a total loss of connection, the public Fiber node can take up to a minute to accept the wallet again, and a purchase made in that time can fail. It's marked as failed, nothing is spent, and it can be bought again.

## For a real agent

Pexora has a [Model Context Protocol](https://modelcontextprotocol.io) connector. Copy your line from the Connect page:

```bash
claude mcp add --transport http pexora https://pexora-app.vercel.app/api/mcp --header "Authorization: Bearer $PEXORA_AGENT_KEY"
```

It gets five tools: `get_allowance`, `list_items`, `order_item`, `pay_bill` and `check_payment`. There is no tool to approve a payment or change a limit.

The same actions are available as a plain API:

| Request | What it does |
| --- | --- |
| `GET /api/v1/me` | What this agent may still spend, and its limits |
| `POST /api/v1/orders` | Order an item from the sample shop and get the bill |
| `POST /api/v1/payments` | Ask to pay a bill: `approved`, `needs_approval` or `rejected`, always with a reason |
| `GET /api/v1/payments?id=…` | What happened to the payment, and whether it was delivered |
| `POST /api/v1/receipts` | For shops: send a signed receipt |

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:4320, with a built-in database
npm test           # 22 tests of the rules, payments, receipts, agents and shops
```

Set `DATABASE_URL` to use a hosted Postgres.

## How we tested it

- **21 automated tests** cover limits, races, duplicates, approvals, final states, forged receipts, separate owners, keys and shops.
- **On the hosted database:** 20 requests at once for a budget that fits 6, and exactly 6 were approved. 10 copies of one request made one payment.
- **Ten servers starting at once:** `test/cold.mjs` sends those 20 requests through ten fresh servers. It found a deadlock in our setup step on the live site, which is fixed: 6 approved, 14 refused, no errors.
- **On Fiber testnet:** `live.mjs` runs the whole product as a new visitor with real payments, including an assistant that shops through the connector, is stopped from paying twice, and is stopped from overspending.
- **Crash test:** `crash.mjs` kills the browser at six moments during a payment. Nothing was ever paid twice or left stuck, and the next payment always worked. In the first run all six were paid once. In the second, shown on the Proof page, five were paid once and Fiber gave up on one, whose money stayed in the wallet. In the third, after the connection fix, all six were paid once.

That last one found a real bug: closing the tab while a payment is settling can jam a Fiber channel for good. The wallet now waits for settlement and replaces a jammed channel by itself.

You can check one of our real receipts in your own browser on the [Proof page](https://pexora-app.vercel.app/proof), and attack the live rules on the [Judges page](https://pexora-app.vercel.app/judges).

## Built with

Next.js, React, TypeScript, Postgres, `@nervosnetwork/fiber-js`, `@ckb-ccc/core`. The rules live in [`lib/guard.ts`](lib/guard.ts), receipts in [`lib/receipts.ts`](lib/receipts.ts), and the wallet in [`wallet/node.js`](wallet/node.js).
