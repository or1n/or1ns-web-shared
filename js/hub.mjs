// Client for the MSClassic hub (apps/hub, port 8770). Every web app uses this to read items, prices and categories,
// ask the Chrome extension for new data, and show where data came from, so all apps share one database.
// Works from any local app: the hub allows 127.0.0.1 and localhost origins. GET answers are cached for 30 seconds.
// the MSClassic suite on this same machine name (127.0.0.1, localhost or a NAS name)
import { HUB_ORIGIN, ON_HUB } from "./hub-origin.mjs";
export { HUB_ORIGIN };
const BASE = ON_HUB ? "" : HUB_ORIGIN;
const cache = new Map();

/** Absolute URL of something the hub serves (an icon path like /data/icons/cozy/85.png, an API path). */
export const hubUrl = (path) => (!path ? null : /^https?:/.test(path) ? path : BASE + path);   // relative on the hub itself (same origin, allowed by its CSP)
/** @param {string} path @param {{ method?: string, body?: unknown, ttl?: number, timeout?: number }} [o] */
const flights = new Map();   // the same GET asked twice at the same time is one request (a page that asks early in parallel and later in order costs nothing extra)
/** @param {string} path @param {{ method?: string, body?: unknown, ttl?: number, timeout?: number }} [o] */
function call(path, o = {}) {
  // a write may change what any read answers, so the short-lived read cache starts over
  if ((o.method || "GET") !== "GET") return callOnce(path, o).finally(() => cache.clear());
  const hit = flights.get(path); if (hit) return hit;
  const p = callOnce(path, o); flights.set(path, p); const end = () => { flights.delete(path); }; p.then(end, end); return p;
}
/** @param {string} path @param {{ method?: string, body?: unknown, ttl?: number, timeout?: number }} [o] */
async function callOnce(path, { method = "GET", body, ttl = 30000, timeout = 5000 } = {}) {
  const key = method === "GET" ? path : null;
  const hit = key && cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.data;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const resp = await fetch(BASE + path, {
      method, signal: ctl.signal, cache: method === "GET" ? "no-cache" : "no-store",   // no-cache: revalidate with If-None-Match, a 304 reuses the body
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!resp.ok) {
      let detail = "";
      let rid = resp.headers.get("X-Request-Id") || "";   // B4: the id that is also in the hub log line of this failure
      try { const j = await resp.json(); detail = j.error || ""; rid = j.request_id || rid; } catch { /* no body */ }
      throw Object.assign(new Error(`hub answered HTTP ${resp.status} for ${path}${detail ? ": " + detail : ""}${rid ? ` (ref ${rid.slice(0, 8)})` : ""}`), { requestId: rid });
    }
    const data = await resp.json();
    if (key) cache.set(key, { at: Date.now(), data });
    return data;
  } catch (err) {
    throw Object.assign(new Error(err.name === "AbortError" ? "the hub did not answer (switch it on in the tray)" : err.message), { requestId: err.requestId || "" });
  } finally { clearTimeout(timer); }
}

/** @param {string} path @param {{ method?: string, body?: unknown, ttl?: number, timeout?: number }} [opts] */
export const hub = (path, opts) => call(path, opts);
/** @param {string} path @param {unknown} body @param {{ ttl?: number, timeout?: number }} [opts] */
export const hubPost = (path, body, opts) => call(path, { ...opts, method: "POST", body });
/**
 * A list route that answers in pages (B3: /api/items, /api/equip, /api/prices/list ...): follows next_cursor and returns the first answer with all the rows
 * in `items`, so callers keep reading `.items` as before.
 * @param {string} path @param {{ ttl?: number, timeout?: number }} [opts]
 */
export async function hubAll(path, opts) {
  const rows = []; let cursor = "", first = null, guard = 0;
  do {
    const r = await call(cursor ? `${path}${path.includes("?") ? "&" : "?"}cursor=${cursor}` : path, opts);
    first ??= r; rows.push(...(r.items || [])); cursor = r.next_cursor || "";
  } while (cursor && ++guard < 500);
  return { ...first, items: rows, next_cursor: null };
}
export const hubOnline = () => call("/api/version", { ttl: 4000, timeout: 1500 }).then(() => true, () => false);

// ---- reading ----
const qs = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") p.set(k, v); return p.toString(); };
/** @param {{ category?: string, q?: string, limit?: number, fields?: string }} [o] */
export const hubItems = ({ category, q, limit = 200, fields } = {}) => call(`/api/items?${qs({ category, q, limit, fields })}`).then((r) => r.items);
export const hubItem = (id) => call(`/api/items/${Number(id)}`);
export const hubPrices = (ids) => call(`/api/prices?ids=${ids.join(",")}`).then((r) => r.prices);
export const hubCategories = () => call("/api/categories").then((r) => r.categories);
/** The newest scan of every item. The hub answers in pages (B3); this follows next_cursor and returns them all. */
export const hubLatestScans = async () => { const out = []; let cursor = ""; do { const r = await call(`/api/db/latest?limit=200${cursor ? "&cursor=" + cursor : ""}`, { ttl: 15000 }); out.push(...r.scans); cursor = r.next_cursor; } while (cursor); return out; };
// ---- game client data (hub /api/game/*): item ids are the game's own ----
/** Game items by id prefix (147 = claws, 207 = stars, 200 = potions), kind or cash; full records with req, stats, stat_range, slots, icon.
 *  @param {{ prefix?: number | string, kind?: string, cash?: number, q?: string, full?: number, limit?: number }} [o] */
export const hubGameItems = ({ prefix, kind, cash, q, full = 1, limit = 5000 } = {}) => call(`/api/game/items?${qs({ prefix, kind, cash, q, full, limit })}`, { ttl: 600000 }).then((r) => r.items);
export const hubGameScrolls = () => call("/api/game/scrolls?limit=5000", { ttl: 600000 }).then((r) => r.items);
/** The footer source line every app shows when it uses the game data. */
export const GAME_CREDIT = "MapleStory and all its art, sprites, icons and game data are by Nexon (originally Wizet). Extracted from the MapleStory Classic client at C:/Nexon/Library/maplestorycw with our own extractor (msclassic/apps/hub/tools/wz: PKG1 .wz reader and encrypted .ms packs, ms-file.mjs ported from WzComparerR2, MIT), by or1n. Used non-commercially; all rights Nexon.";
export const GAME_SOURCE = { name: "MapleStory Classic client (Nexon, originally Wizet)", url: HUB_ORIGIN + "/wiki/game.html#credit", used: GAME_CREDIT };
export const hubOverview = () => call("/api/overview", { ttl: 10000 });
export const hubEquip = (category) => hubAll(`/api/equip?${qs({ category })}`).then((r) => r.items);
export const hubItemStats = (names) => call(`/api/item-stats?names=${encodeURIComponent(names.join("|"))}`).then((r) => r.stats);
/** Newest price per item: { source, category, count, newest, oldest, items: [{ id, name, usual, listed, sold, trend_pct, last_seen, captured_at, icon_url }] } */
/** @param {{ category?: string, source?: string, crate?: string, sub?: string }} [o] */
export const hubPriceList = ({ category, source = "cozy.markets", crate, sub } = {}) => hubAll(`/api/prices/list?${qs({ category, source, crate, sub })}`, { ttl: 8000 });
export const hubSources = () => call("/api/sources").then((r) => r.sources);
export const hubPrefs = (keys) => call(`/api/prefs?keys=${keys.join(",")}`, { ttl: 0 }).then((r) => r.prefs);
export const hubSetPref = (key, value) => call("/api/prefs", { method: "POST", body: { key, value } }).catch(() => null);

// ---- the Chrome extension ----
/** Version of the MSClassic Market Export extension when it runs on this page (it marks the page), else null. */
export const extensionVersion = () => (typeof document !== "undefined" ? document.documentElement.dataset.mscExtension || null : null);

/**
 * Ask the extension for new data. The hub stores a job; the extension runs it on the right page of the site
 * (list pages are read page by page, 100 ms apart, as you would browse them) and reports back.
 *   spec: { kind: "list-prices", params: { url }, returnUrl }  or  { kind: "items-scan", params: { ids: [...] } }
 * Opens the site's page in a new tab; resolves with the finished job. onProgress(text) reports progress.
 */
/** @param {any} spec @param {{ onProgress?: (text: string, job?: any) => void, openWindow?: boolean, timeoutMs?: number }} [o] */
export async function getNewData(spec, { onProgress, openWindow = true, timeoutMs = 20 * 60 * 1000 } = {}) {
  const { job, open_url } = await call("/api/jobs", { method: "POST", body: { ...spec, return_url: spec.returnUrl ?? (typeof location !== "undefined" ? location.href : null), created_by: spec.createdBy ?? "app" } });
  if (openWindow) window.open(open_url, "_blank", "noopener");
  const t0 = Date.now();
  let last = "", fails = 0;
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    let j; try { j = (await call(`/api/jobs/${job.id}`, { ttl: 0 })).job; fails = 0; } catch (e) { if (++fails > 8) throw new Error("lost contact with the hub: " + e.message); continue; }   // a hub restart or a hiccup must not fail a running job
    if (j.progress && j.progress !== last) { last = j.progress; onProgress?.(j.progress, j); }
    if (j.status === "done") return j;
    if (j.status === "failed") throw new Error(j.result?.error || "the extension could not finish the job");
    if (Date.now() - t0 > timeoutMs) throw new Error("timed out waiting for the extension");
  }
}

/** The page where a job's data comes from, for a "Source" link. */
export const SOURCE_PAGES = {
  "cozy.markets": "https://cozy.markets/items",
  "meso.watch": "https://meso.watch/",
  "meowdb": "https://meowdb.com/msclassic",
};
