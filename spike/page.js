import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js";
import { parseDocument } from "yaml";
import { ccc } from "@ckb-ccc/core";
const BOTTLE = { pubkey: "0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71", address: "/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo" };
const hex = (u) => "0x" + [...u].map((b) => b.toString(16).padStart(2, "0")).join("");
const un = (h) => Uint8Array.from(h.slice(2).match(/../g).map((x) => parseInt(x, 16)));
window.newKeys = () => ({ fiber: hex(randomSecretKey()), ckb: hex(randomSecretKey()) });
window.address = async (k) => (await new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), k).getRecommendedAddress());
window.balance = async (k) => ccc.fixedPointToString(await new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), k).getBalance());
window.boot = async (name, keys) => {
  const f = new Fiber(); window.f = f; window.BOTTLE = BOTTLE;
  const c = parseDocument(f.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), { schema: "failsafe" });
  c.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/0");
  c.setIn(["fiber", "bootnode_addrs"], [BOTTLE.address]);
  c.setIn(["fiber", "announce_listening_addr"], "false");
  await f.start(c.toString(), un(keys.fiber), un(keys.ckb), undefined, "error", "agentpay-" + name);
  return f.nodeInfo();
};
window.ready = true;
