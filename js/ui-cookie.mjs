// The visitor's layout choices as one small cookie (suite_ui), shared across the ports of 127.0.0.1 like suite_theme/suite_lang,
// so a page paints in the chosen layout before first paint (read by /shared/js/early-ui.js, no inline script).
// Format: "v=1&nav=left&collapsed=0&shape=soft&cursor=2&font=16&density=compact&motion=off". Values are whitelisted, no personal data.
// Larger state (bento order, section tree) stays in localStorage via central-store.mjs. Pure encode/decode; setUiPref writes the cookie.
export const UI_VERSION = "1";
export const UI_COOKIE = "suite_ui";
export const UI_ALLOWED = {
  nav: ["left", "top", "right"], collapsed: ["0", "1"], shape: ["soft", "sharp"],
  density: ["comfortable", "compact"], motion: ["on", "off", "system"],
};
const NUM = { cursor: [0.5, 8], font: [10, 32] };
/** Keeps only known keys with valid values; an old or missing version gives {}. */
export function decodeUi(text) {
  const out = {};
  const p = new URLSearchParams(String(text ?? ""));
  if (p.get("v") !== UI_VERSION) return out;
  for (const [k, list] of Object.entries(UI_ALLOWED)) { const v = p.get(k); if (v != null && list.includes(v)) out[k] = v; }
  for (const [k, [lo, hi]] of Object.entries(NUM)) { const n = Number(p.get(k)); if (p.get(k) != null && n >= lo && n <= hi) out[k] = String(n); }
  return out;
}
export function encodeUi(ui) {
  const clean = decodeUi("v=" + UI_VERSION + "&" + new URLSearchParams(ui).toString());
  return new URLSearchParams({ v: UI_VERSION, ...clean }).toString();
}
/** Merges one choice into the cookie (SameSite=Lax, a year). */
export function setUiPref(key, value, doc = globalThis.document) {
  if (!doc) return;
  const m = doc.cookie.match(new RegExp("(?:^|; )" + UI_COOKIE + "=([^;]*)"));
  const cur = m ? decodeUi(decodeURIComponent(m[1])) : {};
  doc.cookie = `${UI_COOKIE}=${encodeURIComponent(encodeUi({ ...cur, [key]: String(value) }))}; path=/; max-age=31536000; SameSite=Lax`;
}
