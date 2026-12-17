// A Fiber node that lives in the browser tab. Testnet only. Once a wallet is in this browser, its keys stay here.
import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js"; import { parseDocument } from "yaml"; import { ccc } from "@ckb-ccc/core"; import { pack, unpack } from "./saved.js";
const PEER = { pubkey: "0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71", address: "/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo" };
const hex = (u) => "0x" + [...u].map((b) => b.toString(16).padStart(2, "0")).join(""), bytes = (h) => Uint8Array.from(h.slice(2).match(/../g), (x) => parseInt(x, 16)), num = (n) => "0x" + BigInt(n).toString(16), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keysAt = (name) => "pexora-keys-" + name, newKeys = () => ({ fiber: hex(randomSecretKey()), ckb: hex(randomSecretKey()) });
const moving = (ch) => BigInt(ch?.offered_tlc_balance ?? 0) + BigInt(ch?.received_tlc_balance ?? 0) > 0n;
// Each wallet has a generation. If a channel is jammed beyond repair, we move to a fresh identity instead of leaving the owner stuck.
const slot = (role) => { const g = Number(localStorage.getItem("pexora-gen-" + role) ?? 0); return g ? `${role}-${g}` : role; }, nextSlot = (role) => localStorage.setItem("pexora-gen-" + role, String(Number(localStorage.getItem("pexora-gen-" + role) ?? 0) + 1));
/** starter(role) may return a wallet whose channel is already open. Without one, we make the wallet here, which needs two real transactions. */
export async function openWallet(role, { onStage = () => {}, fund, starter, wasm }) {
  const name = slot(role), db = "pexora-" + name;
  if (!crossOriginIsolated) throw Object.assign(new Error("This browser can't run the wallet."), { unsupported: true });
  let ready = false; const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!localStorage.getItem(keysAt(name))) { const s = await starter?.(role).catch(() => null); if (s) { try { await unpack(db, s.db); ready = true; } catch (e) { console.error(e); nextSlot(role); return openWallet(role, { onStage, fund, wasm }); } } localStorage.setItem(keysAt(name), JSON.stringify(s ? s.keys : newKeys())); }
  const keys = JSON.parse(localStorage.getItem(keysAt(name))), client = new ccc.ClientPublicTestnet(), signer = new ccc.SignerCkbPrivateKey(client, keys.ckb);
  let f; const startOver = async (more) => { kill(); nextSlot(role); return openWallet(role, { onStage, fund, wasm, ...more }); };
  onStage("starting");
  const config = () => { const c = parseDocument(f.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), { schema: "failsafe" }); c.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/0"); c.setIn(["fiber", "bootnode_addrs"], [PEER.address]); c.setIn(["fiber", "announce_listening_addr"], "false"); return c.toString(); };
  const boot = async () => { f = new Fiber(); const w = f.fiberWorker, post = w.postMessage; w.postMessage = (m) => { delete w.postMessage; post.call(w, { ...m, wasm }); }; // hands over the compiled program, see build.mjs
    await f.start(config(), bytes(keys.fiber), bytes(keys.ckb), undefined, "error", db); };
  // Ends a node that has stopped answering, and lets go of anyone still waiting for it. Like closing the tab, everything it needs is already saved.
  const kill = () => { const e = Object.assign(new Error("The wallet is restarting."), { quiet: true }); f.workerFailure = e; f.workerAbort.abort(e); f.fiberWorker.terminate(); f.dbWorker.terminate(); };
  await boot();
  // Other nodes can be connected too. Only the one that holds our channel counts.
  const linked = async () => (await f.listPeers()).peers.some((p) => p.pubkey.replace(/^0x/, "") === PEER.pubkey.slice(2));
  if (local) (window.pexoraDebug ??= {})[role] = { get f() { return f; }, PEER, linked, crash: () => f.fiberWorker.terminate() }; // local testing only
  const connect = async () => { for (let i = 0; i < 100; i++) { if (await linked()) return; if (i === 3 || i % 10 === 0) await f.connectPeer({ address: PEER.address, save: true }).catch(() => {}); await wait(250); } throw new Error("Couldn't reach the Fiber test network. Check your connection and try again."); };
  const channel = async () => (await f.listChannels({})).channels.find((x) => !/clos|abort/i.test(x.state.state_name));
  // "Ready" in the channel list isn't enough after a reconnect: wait until the node can really build a route.
  const routed = async () => { for (let i = 0; i < 150; i++) { try { await f.sendPayment({ target_pubkey: PEER.pubkey, amount: num(100000000n), keysend: true, dry_run: true }); return true; } catch { if (i % 30 === 29) await connect(); await wait(300); } } return false; };
  // Phones cut connections when a page goes to the background and don't always say so. fresh drops the old one first.
  // If the node doesn't come back within 12 seconds, or has crashed, we restart it.
  const within = (ms, p) => Promise.race([p, wait(ms).then(() => { throw new Error("too slow"); })]);
  let waking = null; const wake = (fresh = false) => (waking ??= (async () => {
    try { if (!fresh && (await within(4000, linked()))) return; await within(12000, (async () => { f.fiberWorker.postMessage("pexora-cut"); await connect(); if (!(await routed())) throw new Error("no route"); })()); }
    catch { kill(); await boot(); await connect(); await routed(); } })().finally(() => { waking = null; }));
  onStage("connecting"); await connect();
  if (!(await channel())) {
    onStage("funding"); if ((await signer.getBalance()) < 70000000000n) { await fund(await signer.getRecommendedAddress()); for (let i = 0; (await signer.getBalance()) < 70000000000n; i++) { if (i > 50) throw new Error("The test coins haven't arrived yet. Try again in a minute."); await wait(4000); } }
    onStage("opening"); await f.openChannel({ pubkey: PEER.pubkey, funding_amount: num(50000000000n), public: true });
  }
  for (let i = 0; ; i++) { const ch = await channel(); if (ch?.state.state_name === "ChannelReady") break; if (ch && i === 0) onStage("opening"); if (ready && i > 30) return startOver(); if (i > 520) throw new Error("The channel is taking longer than usual. Reload to keep waiting."); await wait(500); }
  if (!(await routed()) && ready) return startOver();
  // A tab closed mid-payment can leave money half-settled forever. Give it 12 seconds to clear, then start a fresh channel.
  for (let i = 0; moving(await channel()); i++) { if (i === 48) return startOver({ starter }); await wait(250); }
  onStage("ready");
  // A phone can also kill the node without a word. Anything that takes far too long restarts it, and the caller tries again.
  const watched = (o) => Object.fromEntries(Object.entries(o).map(([k, fn]) => [k, (...a) => within(20000, fn(...a)).catch((e) => { if (e.message === "too slow" || f.workerFailure) { e = Object.assign(new Error("The wallet is restarting."), { quiet: true }); wake(true).catch(() => {}); } throw e; })]));
  return { wake, ...watched({
    balance: async () => { const ch = await channel(); return ch ? { send: BigInt(ch.local_balance) - BigInt(ch.offered_tlc_balance ?? 0), receive: BigInt(ch.remote_balance) } : { send: 0n, receive: 0n }; },
    invoice: async (amount, description) => (await f.newInvoice({ amount: num(amount), currency: "Fibt", description, expiry: "0xe10", allow_trampoline_routing: true })).invoice_address,
    read: async (invoice) => { const { invoice: i } = await f.parseInvoice({ invoice }); return { amount: BigInt(i.amount ?? 0), hash: i.data.payment_hash }; },
    // Fiber keeps one payment per invoice, so sending twice can't pay twice.
    pay: async (invoice, maxFee) => { await f.sendPayment({ invoice, trampoline_hops: [PEER.pubkey], max_fee_amount: num(maxFee) }).catch((e) => { if (!/already exists/i.test(e.message)) throw e; }); },
    look: async (hash) => { const p = await f.getPayment({ payment_hash: hash }); return { status: p.status, fee: BigInt(p.fee ?? 0), failure: p.failed_error ?? null }; },
    settled: async () => { for (let i = 0; i < 60; i++) { if (!moving(await channel())) return true; await wait(250); } return false; },
    info: async () => { const ch = await channel(); return { pubkey: (await f.nodeInfo()).pubkey, address: await signer.getRecommendedAddress(), channel: ch?.channel_id ?? null, funding: ch?.channel_outpoint ?? null, onchain: await signer.getBalance(), peers: (await f.listPeers()).peers.length }; },
    }),
    stop: () => f.stop().catch(() => {}),
    // Stops the node cleanly, then copies it out. Used to prepare starter wallets.
    pack: async () => { await f.stop(); return { keys, db: await pack(db) }; },
  };
}
