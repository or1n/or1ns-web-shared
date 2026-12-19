// Adds CSS text to a page without a <style> element: the page policy has no style-src 'unsafe-inline', and a <style> filled by
// script is refused. A constructed stylesheet is set through the CSSOM, which the policy allows.
//   import { adoptCss } from "./css-sheet.mjs";   adoptCss(".x{color:red}");   // optional id: a second call with the same id replaces it
//   adoptCss(css, pip.document, pip) for another window (Picture-in-Picture): its own document and window.
/** @type {Map<string, CSSStyleSheet>} */
const byId = new Map();
/** @param {string} css @param {Document} [doc] @param {Window} [win] @param {string} [id] */
export function adoptCss(css, doc = document, win = window, id = "") {
  const key = id ? (doc === document ? "" : "x") + id : "";
  let sheet = key ? byId.get(key) : undefined;
  if (!sheet) {
    sheet = new /** @type {any} */ (win).CSSStyleSheet();
    if (key) byId.set(key, /** @type {CSSStyleSheet} */ (sheet));
    doc.adoptedStyleSheets = [.../** @type {any} */ (doc.adoptedStyleSheets), sheet];
  }
  /** @type {CSSStyleSheet} */ (sheet).replaceSync(css);
}
