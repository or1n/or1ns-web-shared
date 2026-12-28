// What a product page says about itself (name, price, shop), read safely on the server from a pasted link.
//   const p = await readProductLink("https://shop.example/thing");   // { url, name, shop, priceCents, currency, category }
// The page is untrusted data: only these fields come back, as plain capped text. Missing fields are "" or null.
import { safeFetch } from "./safe-fetch.mjs";
import { parseCents } from "../js/money.mjs";

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€" };
const decode = (s) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (all, e) => {
  if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
  const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});
const text = (v, max = 200) => (typeof v === "string" || typeof v === "number" ? decode(String(v)).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A price as a page writes it (12.99, "1,299.00", "1.299,00") to cents, or null. */
export function priceToCents(v) {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v * 100) : null;
  let s = String(v ?? "").trim();
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  if (/^\d+\.\d{3,}$/.test(s)) s = Number(s).toFixed(2);
  return parseCents(s) ?? null;
}

function metaTags(html) {
  const out = {};
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]{0,2000}"|'[^']{0,2000}'){0,200}>/gi)) {
    const a = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[m[1].toLowerCase()] = m[2] ?? m[3];
    const key = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (key && a.content !== undefined && !(key in out)) out[key] = a.content;
  }
  return out;
}

function findProduct(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 6) return null;
  if (!Array.isArray(node) && [].concat(node["@type"]).some((t) => t === "Product" || t === "ProductGroup")) return node;
  for (const v of Object.values(node)) { const hit = findProduct(v, depth + 1); if (hit) return hit; }
  return null;
}
function jsonLdProduct(html) {
  for (const m of html.matchAll(/<script\b[^>]{0,500}application\/ld\+json[^>]{0,500}>([\s\S]*?)<\/script>/gi)) {
    try { const hit = findProduct(JSON.parse(m[1].trim())); if (hit) return hit; } catch { /* a broken block: try the next */ }
  }
  return null;
}

/** The product fields of an HTML page. Pure. */
export function parsePageMeta(html, url) {
  const meta = metaTags(html), ld = jsonLdProduct(html);
  const offer = [].concat(ld?.offers ?? [])[0] ?? null;
  const price = priceToCents(offer?.price ?? offer?.lowPrice ?? offer?.priceSpecification?.price ?? meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta.price);
  const currency = text(offer?.priceCurrency ?? meta["product:price:currency"] ?? meta["og:price:currency"] ?? meta.pricecurrency, 3).toUpperCase();
  const title = /<title[^>]{0,500}>([^<]{0,1000})<\/title>/i.exec(html)?.[1];
  return {
    name: text(ld?.name) || text(meta["og:title"]) || text(title),
    shop: text(meta["og:site_name"], 80) || new URL(url).hostname.replace(/^www\./, ""),
    priceCents: price,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "EUR",
    category: text([].concat(ld?.category ?? [])[0], 60),
  };
}

/** A pasted link as the https address to read; throws on anything else. */
export function productUrl(raw) {
  let s = String(raw ?? "").trim().slice(0, 2000);
  if (/^www\./i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { throw new Error("not a web address"); }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || u.username || u.password || u.port) throw new Error("not a web address");
  u.hash = "";
  return u;
}

/** Reads a product page. Only the link's own host (and its www form) is contacted; private addresses are refused. */
export async function readProductLink(raw, options = {}) {
  const u = productUrl(raw);
  const read = (url) => safeFetch(url.href, { allow: [url.hostname.toLowerCase()], maxBytes: 3_000_000, timeoutMs: 12000, maxPerMinute: 10, headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (product link reader)", "accept-language": "nl-NL,nl;q=0.9,en;q=0.8" }, ...options });
  let r;
  try { r = await read(u); }
  catch (e) {
    // many shops send shop.nl on to www.shop.nl: the same shop, so one retry there
    if (u.hostname.startsWith("www.") || !/redirect to another host/.test(e.message)) throw e;
    u.hostname = `www.${u.hostname}`; r = await read(u);
  }
  if (!r.ok) throw new Error(`the shop answered ${r.status}`);
  if (!/html/i.test(r.headers.get("content-type") || "")) throw new Error("not a web page");
  return { url: u.href, ...parsePageMeta(r.text(), u.href) };
}
