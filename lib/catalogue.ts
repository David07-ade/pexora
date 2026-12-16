// The sample shop. Its files are small and made up, but they are really delivered: the receipt's fingerprint is the hash of exactly these bytes.
export type Item = { id: string; name: string; about: string; price: string; kind: "data" | "report" | "words" | "feed" };
export const CATALOGUE: Item[] = [
  { id: "weather", name: "Weather feed", about: "Seven days for one city", price: "0.5", kind: "feed" }, { id: "translate", name: "Translation", about: "One page, English to French", price: "1", kind: "words" },
  { id: "dataset", name: "Market dataset", about: "Thirty days of prices", price: "2", kind: "data" }, { id: "report", name: "Research report", about: "A short written summary", price: "4", kind: "report" },
  { id: "news", name: "News digest", about: "Ten headlines, one topic", price: "1.5", kind: "report" }, { id: "companies", name: "Company list", about: "A large export of contacts", price: "9", kind: "data" } ];
export const itemById = (id: string) => CATALOGUE.find((i) => i.id === id);
export function fileFor(itemId: string, paymentId: string) {
  let s = [...paymentId].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const r = (n: number) => (s = (s * 1103515245 + 12345) >>> 0) % n; const head = `Sample file from the Pexora sample shop. The contents are made up.\nOrder ${paymentId}\n\n`;
  if (itemId === "weather") return { name: "weather.csv", text: head + "day,high_c,low_c,rain\n" + Array.from({ length: 7 }, (_, i) => `${i + 1},${26 + r(8)},${19 + r(6)},${r(100)}%`).join("\n") + "\n" };
  if (itemId === "translate") return { name: "translation.txt", text: head + "Bonjour, et merci pour votre commande. Votre colis arrivera jeudi.\n" };
  if (itemId === "news") return { name: "news.txt", text: head + Array.from({ length: 10 }, (_, i) => `${i + 1}. Sample headline number ${1 + r(900)}`).join("\n") + "\n" };
  if (itemId === "report") return { name: "report.txt", text: head + "Summary\nDemand rose in the second half of the sample month, and prices followed two days later.\n\nWhat to watch\nThe gap between orders and deliveries.\n" };
  if (itemId === "companies") return { name: "companies.csv", text: head + "company,city\n" + Array.from({ length: 12 }, (_, i) => `Sample Company ${i + 1},City ${1 + r(9)}`).join("\n") + "\n" };
  return { name: "dataset.csv", text: head + "day,price\n" + Array.from({ length: 30 }, (_, i) => `${i + 1},${(40 + r(900) / 100).toFixed(2)}`).join("\n") + "\n" };
}
