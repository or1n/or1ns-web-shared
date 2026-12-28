import test from "node:test";
import assert from "node:assert/strict";
import { parsePageMeta, priceToCents, productUrl, readProductLink } from "./page-meta.mjs";
import { resetBudgets } from "./safe-fetch.mjs";

const page = `<html><head><title>Fallback title</title><meta property="og:site_name" content="Demo Shop">
<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Kettle &amp; lid","category":"Kitchen","offers":{"@type":"Offer","price":"24.95","priceCurrency":"EUR"}}]}</script></head></html>`;
const answer = (body, headers = { "content-type": "text/html" }) => async () => new Response(body, { status: 200, headers });
const publicIp = async () => ["93.184.216.34"];

test("price formats", () => {
  for (const [v, c] of [[12.9, 1290], ["12,50", 1250], ["1.299,00", 129900], ["1,299.00", 129900], ["12.990", 1299], ["free", null], [-1, null]]) assert.equal(priceToCents(v), c, String(v));
});
test("JSON-LD first, then meta tags and the title", () => {
  assert.deepEqual(parsePageMeta(page, "https://www.demo.example/k"), { name: "Kettle & lid", shop: "Demo Shop", priceCents: 2495, currency: "EUR", category: "Kitchen" });
  const meta = parsePageMeta(`<meta property="og:title" content='Lamp <b>'><meta property="product:price:amount" content="9.5">`, "https://www.demo.example/l");
  assert.deepEqual([meta.name, meta.priceCents, meta.shop], ["Lamp b", 950, "demo.example"]);
  assert.equal(parsePageMeta("<title>Only a title</title><script type=application/ld+json>{broken</script>", "https://a.example/").name, "Only a title");
});
test("only plain https addresses", () => {
  assert.equal(productUrl("www.demo.example/x#top").href, "https://www.demo.example/x");
  assert.equal(productUrl("http://demo.example/x").protocol, "https:");
  for (const bad of ["file:///etc/passwd", "javascript:alert(1)", "https://u:p@demo.example/", "https://demo.example:8780/", "hello"]) assert.throws(() => productUrl(bad), /not a web address/, bad);
});
test("reads a page, refuses private hosts and non-pages", async () => {
  resetBudgets();
  const r = await readProductLink("https://demo.example/k", { fetchImpl: answer(page), resolve: publicIp });
  assert.equal(r.name, "Kettle & lid");
  await assert.rejects(readProductLink("https://127.0.0.1/", { fetchImpl: answer(page) }), /private or loopback/);
  await assert.rejects(readProductLink("https://inside.example/", { fetchImpl: answer(page), resolve: async () => ["10.0.0.5"] }), /private or loopback/);
  await assert.rejects(readProductLink("https://demo.example/f", { fetchImpl: answer("{}", { "content-type": "application/json" }), resolve: publicIp }), /not a web page/);
});
test("one retry on the www form of the same shop, never another host", async () => {
  resetBudgets();
  const to = (loc) => async (u) => (u.hostname === "demo.example" ? new Response(null, { status: 301, headers: { location: loc } }) : new Response(page, { status: 200, headers: { "content-type": "text/html" } }));
  assert.equal((await readProductLink("https://demo.example/k", { fetchImpl: to("https://www.demo.example/k"), resolve: publicIp })).url, "https://www.demo.example/k");
  const elsewhere = async () => new Response(null, { status: 301, headers: { location: "https://evil.example/" } });
  await assert.rejects(readProductLink("https://demo.example/k", { fetchImpl: elsewhere, resolve: publicIp }), /another host/);
});
