// One place for every MSClassic app's saved state: the hub (port 8770), which keeps it in the shared user data folder
// (work-files/userdata/MSClassicSuite/hub-user/appstate/<app>.json, versioned). localStorage is only a fast copy.
//   - at start the hub's copy is put into localStorage before the app reads it (the hub wins; a key only this browser has is sent up),
//   - every later setItem / removeItem of a matching key is sent to the hub (half a second after the last change).
// Without the hub the app still works from localStorage and catches up next time.
//
// Automatic (the shell imports it first): on the hub's own pages every key is kept. Suite-wide keys (theme, header, cursor, arrange,
// collapsed sections) go to "suite", so all apps share them; the rest go to the app named by the first part of the path.
// Explicit:  import "/shared/js/central-store.mjs?app=mwatch&prefix=msc.mwatch."  (only those keys, under that app)
import { HUB_ORIGIN, ON_HUB } from "./hub-origin.mjs";
const HUB = typeof location === "undefined" || ON_HUB ? "" : HUB_ORIGIN;   // same origin on the hub
const SUITE_KEYS = ["msclassic.", "ui.", "theme", "suite_", "bento.arrange", "collapse", "cursor"];   // shared by every app
// Kept as one timestamped settings document per app (app-prefs.mjs, hub /api/prefs/doc): never also mirrored here, or two copies would disagree.
const DOC_KEYS = /^(sin-builder\.state\.v3|scroll-lab\.v2|compass\.)/;
const NEVER = /cache|livereload|errors?$|^__|debug/i;                                                  // local only: big or per-browser

const q = new URL(import.meta.url).searchParams;
const explicit = q.has("app");
const onHub = typeof location !== "undefined" && location.origin === HUB;
// the app file for each page path (older names kept, so saved settings are found)
const PATH_APP = { "sin-builder": "sin-funding", compass: "market-compass", "scroll-lab": "scroll-lab", hub: "hub", wiki: "hub", "maple-watch": "hub", "nx-portfolio": "nx-portfolio" };
const first = (typeof location !== "undefined" ? location.pathname.split("/").filter(Boolean)[0] : "") || "home";
const PAGE_APP = PATH_APP[first] || first;
const PREFIXES = (q.get("prefix") || "").split(",").filter(Boolean);

/** Which app file a key belongs to, or null when it stays in this browser only. */
export function ownerOf(key, { explicitApp = null, prefixes = [], pageApp = "home" } = {}) {
  const k = String(key);
  if (explicitApp) return prefixes.some((p) => k.startsWith(p)) ? explicitApp : null;
  if (NEVER.test(k) || DOC_KEYS.test(k)) return null;
  return SUITE_KEYS.some((p) => k.startsWith(p)) ? "suite" : pageApp.replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "home";
}
const owner = (k) => ownerOf(k, { explicitApp: explicit ? q.get("app") : null, prefixes: PREFIXES, pageApp: PAGE_APP });
/** Sends one key to the hub; true when the hub stored it. */
const send = (app, key, value) => fetch(`${HUB}/api/appstate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app, key, value }), keepalive: value == null || value.length < 60000 }).then((r) => r.ok, () => false);

// Keys changed here that the hub has not confirmed yet (saved while it was off). Kept in this browser only, so the next start
// sends them up instead of overwriting them with the hub's older copy.
const DIRTY = "__central.dirty";
/** @param {Storage} store @returns {Set<string>} */
export function dirtyKeys(store) { try { return new Set(JSON.parse(store.getItem(DIRTY) || "[]")); } catch { return new Set(); } }
/** @param {Storage} store @param {(this: Storage, k: string, v: string) => void} [write] the unpatched setItem */
export function markDirty(store, key, on, write = store.setItem) {
  const s = dirtyKeys(store); if (s.has(key) === on) return;
  if (on) s.add(key); else s.delete(key);
  try { write.call(store, DIRTY, JSON.stringify([...s])); } catch { /* storage full: this change is only sent once */ }
}
/** Should the hub's value be copied over this browser's one? Not while a local change waits to be sent. */
export const hubWins = (key, pending) => !pending.has(key);

let ls = null; try { ls = typeof window !== "undefined" ? window.localStorage : null; } catch { /* blocked */ }
if (ls && (explicit ? PREFIXES.length : onHub) && !/** @type {any} */ (window).__centralStore) {
  /** @type {any} */ (window).__centralStore = true;
  const apps = [...new Set(explicit ? [q.get("app")] : ["suite", PAGE_APP])];
  const set = Storage.prototype.setItem, del = Storage.prototype.removeItem;
  const push = (k) => { const v = ls.getItem(k); return send(owner(k), k, v).then((ok) => { if (ok && ls.getItem(k) === v) markDirty(ls, k, false, set); }); };
  try {
    const pending = dirtyKeys(ls);
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
    const got = await Promise.all(apps.map((a) => fetch(`${HUB}/api/appstate?app=${encodeURIComponent(a)}`, { signal: ctl.signal, cache: "no-store" }).then((r) => r.json()).then((j) => [a, j.state || {}])));
    clearTimeout(t);
    const hub = Object.fromEntries(got);
    for (const [a, st] of got) for (const [k, v] of Object.entries(st)) if (owner(k) === a && typeof v === "string" && hubWins(k, pending)) ls.setItem(k, v);
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i), a = owner(k); if (a && hub[a] && !(k in hub[a]) && !pending.has(k)) send(a, k, ls.getItem(k)); }
    for (const k of pending) { if (owner(k)) push(k); else markDirty(ls, k, false); }
  } catch { /* hub off: this browser's copy for now */ }
  const timers = {};
  const later = (k) => { markDirty(ls, k, true, set); clearTimeout(timers[k]); timers[k] = setTimeout(() => { delete timers[k]; push(k); }, 500); };
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === ls && owner(k)) later(k); };
  Storage.prototype.removeItem = function (k) { del.call(this, k); if (this === ls && owner(k)) later(k); };
  addEventListener("pagehide", () => { for (const k of Object.keys(timers)) { clearTimeout(timers[k]); push(k); } });
}
