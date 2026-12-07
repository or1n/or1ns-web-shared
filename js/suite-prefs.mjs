// Preferences every app of a suite shares: theme (dark / light) and language (en / nl).
// The apps run on different ports of 127.0.0.1, so each has its own localStorage; cookies are shared across ports,
// so the choice is kept in a cookie and follows you from one app to the next. localStorage is only a fallback.
const NAME = { theme: "suite_theme", lang: "suite_lang" };
const DEFAULTS = { theme: "dark", lang: "en" };

function readCookie(n) {
  const m = document.cookie.split("; ").find((c) => c.startsWith(n + "="));
  return m ? decodeURIComponent(m.slice(n.length + 1)) : null;
}
export function getPref(key) {
  const n = NAME[key] || "suite_" + key;
  let v = readCookie(n);
  if (v == null) { try { v = localStorage.getItem(n); } catch { /* storage blocked */ } }
  return v ?? DEFAULTS[key] ?? null;
}
export function setPref(key, value) {
  const n = NAME[key] || "suite_" + key;
  document.cookie = `${n}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
  try { localStorage.setItem(n, value); } catch { /* storage blocked */ }
  applyPrefs();
  dispatchEvent(new CustomEvent("suite:prefs", { detail: { key, value } }));
}
/** Puts the shared theme and language on <html> (data-theme, lang). */
export function applyPrefs() {
  const root = document.documentElement;
  root.dataset.theme = getPref("theme") === "light" ? "light" : "dark";
  root.lang = getPref("lang") === "nl" ? "nl" : "en";
}
// another app (another port) may have changed them: pick that up when you come back to this tab
let last = "";
const sync = () => { const now = getPref("theme") + "|" + getPref("lang"); if (now === last) return; const first = !last; last = now; applyPrefs(); if (!first) dispatchEvent(new CustomEvent("suite:prefs", { detail: { key: "*" } })); };
sync();
addEventListener("focus", sync);
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });

/** A tiny translator: tr(dict, "key") with dict = { en: {...}, nl: {...} }; falls back to English, then the key. */
export const tr = (dict, key) => dict[getPref("lang")]?.[key] ?? dict.en?.[key] ?? key;
