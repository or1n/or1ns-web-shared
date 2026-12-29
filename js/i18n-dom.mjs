// Translates an app's interface (not the user's own data) between English and Dutch, following the suite's language switch.
//   import { translatePage } from "/shared/js/i18n-dom.mjs";
//   translatePage({ base: "en", words: { "Add a task": "Taak toevoegen", ... }, skip: ["#sheet"] });
// sentences  also translate a text of several sentences one sentence at a time
// base   the language the page is written in ("en" or "nl")
// words  base text -> other language text (exact match after trimming); a function value gets the text and returns the other one
// skip   selectors whose content is the user's own (a CV, an invoice preview): never translated
// only   a selector: translate inside matching elements and nowhere else (the page chrome, i18n-chrome.mjs)
// Text nodes, and the placeholder / title / aria-label / alt attributes, are swapped; anything drawn later is translated as it appears.
import { getPref } from "./suite-prefs.mjs";
import { shellPairs } from "./i18n-shell.mjs";
import { bySentence } from "./i18n-phrases.mjs";

const ATTRS = ["placeholder", "title", "aria-label", "alt", "data-tip"];
const norm = (s) => s.replace(/\s+/g, " ").trim();
const SHELL_NL = new Map(shellPairs());   // the shell strings live in i18n-shell.mjs
const SHELL_EN = new Map([...SHELL_NL].map(([k, v]) => [v, k]));

export function translatePage({ base = "en", words = {}, patterns = [], sentences = false, skip = [], only = "", root = document.body } = {}) {
  const there = new Map(Object.entries(words).map(([k, v]) => [norm(k), v]));
  const back = new Map([...there].filter(([, v]) => typeof v === "string").map(([k, v]) => [norm(v), k]));
  const attrSkip = ["script", "style", "[data-no-translate]", ...skip].join(",");   // a field's placeholder and title are interface text
  const skipSel = [attrSkip, "textarea", "input", "select option[data-user]", "[contenteditable=true]"].join(",");   // ... what is typed in it is not
  let lang = getPref("lang") === "nl" ? "nl" : "en";

  // one string to the current language: exact word list first, then patterns ([regex in base, replacer], e.g. "3 items" -> "3 stuks")
  const conv = (s) => {
    const k = norm(s); if (!k) return null;
    const hit = one(k); if (hit != null || !sentences || lang !== "nl" || base !== "en") return hit;
    return bySentence(k, one);
  };
  const one = (k) => {
    // the shared header and footer are written in English in every app: they follow the switch on their own
    if (lang === "nl" && SHELL_NL.has(k)) return SHELL_NL.get(k);
    if (lang === "en" && SHELL_EN.has(k)) return SHELL_EN.get(k);
    if (lang === base) { const b = back.get(k); return b ?? null; }
    const v = there.get(k); if (v !== undefined) return typeof v === "function" ? v(k) : v;
    for (const [re, fn] of patterns) { const m = k.match(re); if (m) return typeof fn === "function" ? fn(...m) : k.replace(re, fn); }
    return null;
  };
  const keep = (whole, inner) => whole.replace(norm(whole), inner);   // keeps the spaces around the text
  const textNode = (n) => { const p = n.parentElement; if (!p || p.closest(skipSel) || (only && !p.closest(only))) return; const t = conv(n.nodeValue); if (t != null && t !== norm(n.nodeValue)) n.nodeValue = keep(n.nodeValue, t); };
  const element = (el) => {
    if (el.closest?.(attrSkip) || (only && !el.closest?.(only))) return;
    for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const t = conv(v); if (t != null && t !== v) el.setAttribute(a, t); } }
  };
  const walk = (node) => {
    if (node.nodeType === 3) return textNode(node);
    if (node.nodeType !== 1) return;
    element(node);
    const tw = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) n.nodeType === 3 ? textNode(n) : element(n);
  };
  let busy = false;
  const all = () => { busy = true; walk(root); document.documentElement.lang = lang; busy = false; };
  // a pattern result cannot be turned back exactly, so going back to the base language redraws from the app (it listens to suite:prefs too)
  const mo = new MutationObserver((list) => {
    if (busy) return; busy = true;
    for (const m of list) { if (m.type === "characterData") textNode(m.target); else if (m.type === "attributes") element(m.target); else m.addedNodes.forEach(walk); }
    busy = false;
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // back to the page's own language: patterns cannot be undone word for word, so the page simply draws itself again
  addEventListener("suite:prefs", () => { const l = getPref("lang") === "nl" ? "nl" : "en"; if (l === lang) return; if (l === base) return location.reload(); lang = l; all(); });
  all();
  return { refresh: all };
}
