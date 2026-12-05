// What a scroll really costs and whether it can be bought right now. The hub's "usual price" is a typical SOLD price: it says nothing
// about whether anybody lists the scroll today (a scroll with a usual price of 22K can have no seller at all). So the price used comes from
// the listings of the last 24 hours: the cheap end of them (20th percentile, so one lowball bait listing does not set the price), and a
// scroll nobody lists is "not available" until it is scanned again or you enter a price yourself.
import { hub } from "./hub.mjs";
import { isFresh } from "./fresh-listings.mjs";

const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y); const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
const DAY_MIN = 24 * 60;
const WINDOW_MIN = 6 * 60;   // a scroll's price comes from the last 6 hours when at least 3 listings are that fresh, else from the last 24 hours

/** Map(hubId -> { state: "listed" | "none" | "unscanned" | "old", n, min, price, usual, scanAt, newest }) for the given hub scroll items. */
export async function scrollMarket(hubScrolls, { ttl = 60000, concurrency = 6 } = {}) {
  const out = new Map();
  const queue = hubScrolls.filter((h) => h?.id != null);
  await Promise.all(Array.from({ length: concurrency }, async () => {
    for (let h; (h = queue.shift()); ) {
      try {
        const d = await hub(`/api/listings?item_id=${h.id}`, { ttl });
        const day = (d.listings || []).filter((l) => l.price > 0 && isFresh(l, DAY_MIN));
        const recent = day.filter((l) => isFresh(l, WINDOW_MIN));
        const rows = recent.length >= 3 ? recent : day, windowH = recent.length >= 3 ? 6 : 24;
        const prices = rows.map((l) => l.price);
        const scanAt = d.scan?.captured_at ?? null;
        const scanAgeMin = scanAt ? (Date.now() - Date.parse(scanAt)) / 60000 : Infinity;
        const state = !d.scan ? "unscanned" : scanAgeMin > DAY_MIN ? "old" : rows.length ? "listed" : "none";
        out.set(h.id, { state, windowH, book: rows.map((l) => ({ price: l.price, stock: Math.max(1, l.stock || 1) })).sort((a, b) => a.price - b.price).slice(0, 80), n: rows.length, min: prices.length ? Math.min(...prices) : null, price: prices.length >= 3 ? Math.round(quantile(prices, 0.2)) : prices.length ? Math.min(...prices) : null, usual: h.usual ?? null, scanAt, newest: rows.map((l) => l.listed_at).sort().pop() ?? null });
      } catch { out.set(h.id, { state: "unscanned", n: 0, min: null, price: null, usual: h.usual ?? null, scanAt: null, newest: null }); }
    }
  }));
  return out;
}

/** The price to plan with: the market price when the scroll is listed, the usual price (flagged) when it was never scanned or the scan is old, nothing when nobody lists it. */
export function scrollPrice(m, usual) {
  if (!m) return { price: usual ?? null, note: usual != null ? "usual sold price (no listing data)" : "no data", available: usual != null };
  if (m.state === "listed") return { price: m.price, note: `cheapest end of ${m.n} listing${m.n === 1 ? "" : "s"} in the last ${m.windowH ?? 24} h (lowest ${m.min})`, available: true };
  if (m.state === "none") return { price: null, note: `nobody lists it right now${m.usual != null ? ` (it last sold around ${m.usual.toLocaleString("en-US")})` : ""}`, available: false };
  return { price: m.usual ?? null, note: m.state === "old" ? "usual sold price: the scan is older than a day" : "usual sold price: not scanned yet", available: m.usual != null };
}
