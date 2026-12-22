// WCAG 2.x contrast ratio, pure functions (no DOM). Used by suite-settings.test.mjs to keep every suite config readable (AA).
//   contrastRatio("#000", "#fff") -> 21 ;  checkPair(fg, bg, 4.5) -> { ratio, ok }
export const AA_TEXT = 4.5;
/** "#rgb", "#rrggbb" or "rgb(r, g, b)" -> [r,g,b] 0-255, or null. */
export function parseColor(c) {
  const s = String(c ?? "").trim().toLowerCase();
  let m = /^#([0-9a-f]{3,4})$/.exec(s);
  if (m) return [...m[1].slice(0, 3)].map((h) => parseInt(h + h, 16));
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
/** @param {number[]} rgb */
export function luminance(rgb) {
  const [r, g, b] = rgb;
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrastRatio(a, b) {
  const x = parseColor(a), y = parseColor(b);
  if (!x || !y) return null;
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}
export function checkPair(fg, bg, min = AA_TEXT) {
  const ratio = contrastRatio(fg, bg);
  return { ratio, ok: ratio === null ? true : ratio >= min };
}
