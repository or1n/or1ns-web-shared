// One place for every MSClassic app's saved state: the hub (apps/hub, port 8770), which keeps it in the shared user data folder
// (work-files/userdata/MSClassicSuite/hub-user/appstate/<app>.json). Apps keep using localStorage as they always did; this module,
// imported FIRST with ?app=<name>&prefix=<key prefix>, makes those keys follow the hub:
//   - at start the hub's copy is put into localStorage before the app reads it (the hub wins; a key only this browser has is sent up),
//   - every later setItem / removeItem of a matching key is sent to the hub (half a second after the last change).
// Without the hub the app still works from localStorage and catches up next time.
const HUB = "http://127.0.0.1:8770";
const q = new URL(import.meta.url).searchParams;
const APP = q.get("app") || "app", PREFIXES = (q.get("prefix") || "").split(",").filter(Boolean);
const mine = (k) => PREFIXES.some((p) => String(k).startsWith(p));
const send = (key, value) => fetch(`${HUB}/api/appstate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app: APP, key, value }), keepalive: value == null || value.length < 60000 }).catch(() => {});

let ls = null; try { ls = window.localStorage; } catch { /* blocked */ }
if (ls && PREFIXES.length) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
    const hub = (await (await fetch(`${HUB}/api/appstate?app=${encodeURIComponent(APP)}`, { signal: ctl.signal, cache: "no-store" })).json()).state || {};
    clearTimeout(t);
    for (const [k, v] of Object.entries(hub)) if (mine(k) && typeof v === "string") ls.setItem(k, v);
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (mine(k) && !(k in hub)) send(k, ls.getItem(k)); }
  } catch { /* hub off: this browser's copy for now */ }
  const timers = {};
  const later = (k, v) => { clearTimeout(timers[k]); timers[k] = setTimeout(() => send(k, v), 500); };
  const set = Storage.prototype.setItem, del = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === ls && mine(k)) later(k, String(v)); };
  Storage.prototype.removeItem = function (k) { del.call(this, k); if (this === ls && mine(k)) later(k, null); };
  addEventListener("pagehide", () => { for (const k of Object.keys(timers)) { clearTimeout(timers[k]); send(k, ls.getItem(k)); } });
}
export {};
