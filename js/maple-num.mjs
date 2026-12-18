// Sprite digits for counts, levels and prices (MapleStory look). Needs the atlas css (themes/maplestory.css loads it).
//   import { num } from "/shared/js/maple-num.mjs";  html`${num(1234)}`
// Outside maple-pixel mode, or for anything that is not a plain non-negative integer, the number is plain text.
import { html } from "./view.mjs";

/** @param {number|string} n @returns {string[]} digit characters, or [] when n is not a plain integer */
export const digitsOf = (n) => (/^\d{1,15}$/.test(String(n)) ? [...String(n)] : []);

/** @param {number|string} n @param {{ label?: string }} [o] */
export function num(n, { label } = {}) {
  const d = digitsOf(n);
  if (!d.length || document.documentElement.dataset.uiStyle !== "maple-pixel") return html`<span class="ms-num">${String(n)}</span>`;
  return html`<span class="ms-num" role="img" aria-label=${label ?? String(n)}>${d.map((c) => html`<i class="ms-d ms-d${c}"></i>`)}</span>`;
}
