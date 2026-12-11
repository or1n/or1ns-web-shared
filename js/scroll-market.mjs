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
  // the hub picks each scroll's newest real price in one call (fresh asks, then the last 72 h of sales, then day-old asks, then usual)
  try {
    const all = (await hub("/api/scroll-prices", { ttl })).prices || {};
    const out = new Map();
    for (const h of hubScrolls) { const x = all[h.id]; if (x) out.set(h.id, { state: x.state, source: x.source, windowH: x.source === "sales" ? 72 : Math.ceil(x.ageH ?? 24), book: x.book || null, n: x.n, min: x.min ?? null, price: x.price, usual: x.usual ?? h.usual ?? null, scanAt: x.scanAt, newest: x.at, ageH: x.ageH, median: x.median ?? null, gap: !!x.gap, available: x.available, sold7: x.sold7, sold30: x.sold30 }); }
    if (out.size) return out;
  } catch { /* an older hub: read each scroll's listings below */ }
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
  if (m.state === "sold") return { price: m.price, note: `median of ${m.n} sales in the last 72 h (newest ${Math.round(m.ageH ?? 0)} h ago); nobody lists it in a fresh scan`, available: true };
  // not readily available (hub rule: fresh asks from 3+ sellers or 3+ sales in 3 days): its price is shown, it is not planned with
  if (m.available === false && (m.source === "snapshot" || m.source === "usual")) return { price: null, seen: m.price, note: `not readily available: ${m.sold30 ?? 0} sold in 30 days${m.source === "snapshot" ? `, ${m.n} listed ${Math.round(m.ageH ?? 0)} h ago from ${m.min} (median ${m.median})` : `, last usual price ${m.price}`}${m.gap ? "; the listing scan saved none of them" : ""}`, available: false };
  if (m.source === "snapshot") return { price: m.price, note: `cheap end (p25) of ${m.n} listings the site's list page counted ${Math.round(m.ageH ?? 0)} h ago (lowest ${m.min}, median ${m.median})`, available: true, stale: true };
  if (m.state === "none") return { price: null, note: `nobody lists it right now${m.usual != null ? ` (it last sold around ${m.usual.toLocaleString("en-US")})` : ""}`, available: false };
  return { price: m.usual ?? null, note: (m.state === "old" ? "usual sold price: the scan is older than a day" : "usual sold price: not scanned yet") + (m.ageH != null && Number.isFinite(m.ageH) ? `, price list ${Math.round(m.ageH)} h old` : ""), available: m.usual != null };
}
