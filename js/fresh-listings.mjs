// Which listings may be BOUGHT from. A listing older than an hour is almost always sold or sniped already, so buying
// decisions look at the last hour; when an item has nothing that recent, older ones are used instead (flagged by the caller).
// Older listings stay fine for PRICE CHECKING (what something usually costs). Merching (buy, scroll, resell) never falls back.
export const FRESH_MIN = 60;
export const isFresh = (l, minutes = FRESH_MIN, now = Date.now()) => !!l?.listed_at && now - Date.parse(l.listed_at) <= minutes * 60000;
/** Last hour first; per group (default: all listings together) older ones only when the group has no fresh one. */
/** @param {any[]} listings @param {{ minutes?: number, key?: (l: any) => string, now?: number }} [o] */
export function preferFresh(listings, { minutes = FRESH_MIN, key = () => "", now = Date.now() } = {}) {
  const groups = new Map();
  for (const l of listings) { const k = key(l); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(l); }
  const out = [];
  for (const g of groups.values()) { const f = g.filter((l) => isFresh(l, minutes, now)); out.push(...(f.length ? f : g)); }
  return out;
}
/** Merching: only the last hour, no fallback. */
export const freshOnly = (listings, minutes = FRESH_MIN, now = Date.now()) => listings.filter((l) => isFresh(l, minutes, now));
