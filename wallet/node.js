// A Fiber node that lives in the browser tab. Testnet only: keys stay in this browser and never reach our server.
import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js"; import { parseDocument } from "yaml"; import { ccc } from "@ckb-ccc/core";
const PEER = { pubkey: "0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71", address: "/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo" };
const hex = (u) => "0x" + [...u].map((b) => b.toString(16).padStart(2, "0")).join(""), bytes = (h) => Uint8Array.from(h.slice(2).match(/../g), (x) => parseInt(x, 16)), num = (n) => "0x" + BigInt(n).toString(16), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keysFor = (name) => { const k = "pexora-keys-" + name, saved = localStorage.getItem(k); if (saved) return JSON.parse(saved); const v = { fiber: hex(randomSecretKey()), ckb: hex(randomSecretKey()) }; localStorage.setItem(k, JSON.stringify(v)); return v; };
const moving = (ch) => BigInt(ch?.offered_tlc_balance ?? 0) + BigInt(ch?.received_tlc_balance ?? 0) > 0n;
// Each wallet has a generation. If a channel is jammed beyond repair, we move to a fresh identity instead of leaving the owner stuck.
const slot = (role) => { const g = Number(localStorage.getItem("pexora-gen-" + role) ?? 0); return g ? `${role}-${g}` : role; };
export async function openWallet(role, { onStage = () => {}, fund }) {
  const name = slot(role);
  if (!crossOriginIsolated) throw Object.assign(new Error("This browser can't run the wallet."), { unsupported: true });
  onStage("starting"); const local = ["localhost", "127.0.0.1"].includes(location.hostname); const keys = keysFor(name), f = new Fiber(), client = new ccc.ClientPublicTestnet(), signer = new ccc.SignerCkbPrivateKey(client, keys.ckb);
  const c = parseDocument(f.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), { schema: "failsafe" });
  c.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/0"); c.setIn(["fiber", "bootnode_addrs"], [PEER.address]); c.setIn(["fiber", "announce_listening_addr"], "false");
  await f.start(c.toString(), bytes(keys.fiber), bytes(keys.ckb), undefined, "error", "pexora-" + name);
  if (local) (window.pexoraDebug ??= {})[role] = { f, PEER }; // local testing only
  const connect = async () => { for (let i = 0; i < 30; i++) { if ((await f.listPeers()).peers.length) return; if (i % 5 === 0) await f.connectPeer({ address: PEER.address, save: true }).catch(() => {}); await wait(800); } throw new Error("Couldn't reach the Fiber test network. Check your connection and try again."); };
  const channel = async () => (await f.listChannels({})).channels.find((x) => !/clos|abort/i.test(x.state.state_name));
  onStage("connecting"); await connect();
  if (!(await channel())) {
    onStage("funding"); if ((await signer.getBalance()) < 70000000000n) { await fund(await signer.getRecommendedAddress()); for (let i = 0; (await signer.getBalance()) < 70000000000n; i++) { if (i > 50) throw new Error("The test coins haven't arrived yet. Try again in a minute."); await wait(4000); } }
    onStage("opening"); await f.openChannel({ pubkey: PEER.pubkey, funding_amount: num(50000000000n), public: true });
  }
  for (let i = 0; ; i++) { const ch = await channel(); if (ch?.state.state_name === "ChannelReady") break; if (ch && i === 0) onStage("opening"); if (i > 130) throw new Error("The channel is taking longer than usual. Reload to keep waiting."); await wait(2000); }
  // "Ready" in the channel list isn't enough after a reload: wait until the node can really build a route.
  for (let i = 0; i < 45; i++) { try { await f.sendPayment({ target_pubkey: PEER.pubkey, amount: num(100000000n), keysend: true, dry_run: true }); break; } catch { if (i % 10 === 9) await connect(); await wait(1000); } }
  // A tab closed mid-payment can leave money half-settled forever. Give it 12 seconds to clear, then start a fresh channel.
  for (let i = 0; moving(await channel()); i++) { if (i === 12) { await f.stop().catch(() => {}); localStorage.setItem("pexora-gen-" + role, String(Number(localStorage.getItem("pexora-gen-" + role) ?? 0) + 1)); return openWallet(role, { onStage, fund }); } await wait(1000); }
  onStage("ready");
  return {
    balance: async () => { const ch = await channel(); return ch ? { send: BigInt(ch.local_balance) - BigInt(ch.offered_tlc_balance ?? 0), receive: BigInt(ch.remote_balance) } : { send: 0n, receive: 0n }; },
    invoice: async (amount, description) => (await f.newInvoice({ amount: num(amount), currency: "Fibt", description, expiry: "0xe10", allow_trampoline_routing: true })).invoice_address,
    read: async (invoice) => { const { invoice: i } = await f.parseInvoice({ invoice }); return { amount: BigInt(i.amount ?? 0), hash: i.data.payment_hash }; },
    // Fiber keeps one payment per invoice, so sending twice can't pay twice.
    pay: async (invoice, maxFee) => { await connect(); await f.sendPayment({ invoice, trampoline_hops: [PEER.pubkey], max_fee_amount: num(maxFee) }).catch((e) => { if (!/already exists/i.test(e.message)) throw e; }); },
    look: async (hash) => { const p = await f.getPayment({ payment_hash: hash }); return { status: p.status, fee: BigInt(p.fee ?? 0), failure: p.failed_error ?? null }; },
    settled: async () => { for (let i = 0; i < 60; i++) { if (!moving(await channel())) return true; await wait(250); } return false; },
    info: async () => { const ch = await channel(); return { pubkey: (await f.nodeInfo()).pubkey, address: await signer.getRecommendedAddress(), channel: ch?.channel_id ?? null, funding: ch?.channel_outpoint ?? null, onchain: await signer.getBalance(), peers: (await f.listPeers()).peers.length }; },
    stop: () => f.stop().catch(() => {}),
  };
}
