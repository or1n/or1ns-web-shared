// Finds the text a person can read in an app's sources and data files, so a test can fail when one has no Dutch yet (Node only).
//   const missing = missingPhrases({ files: [...], data: [{ file, keys: ["what"] }], known: ["Scan this PC"], ignore: ["^pattern$"] });
// A phrase is: template and attribute text of html``, the sinks of i18n-scan, and every string literal that reads as words
// (two words, or one capitalised word); "${...}" becomes "{}". `ignore` is a list of regex sources for strings that are not interface text.
import { readFileSync } from "node:fs";
import { scanSource } from "./i18n-scan.mjs";
import { bySentence } from "./i18n-phrases.mjs";

const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const READS = (s) => /[A-Za-z]{2,}[,.:;!?)"']* +["'(]?[A-Za-z]{2,}/.test(s) || /^[A-Z][a-z]{2,}[.…:?!]?$/.test(s) || /^(\{\} )+[a-z]{3,}[a-z .]*$/i.test(s) || /^[A-Za-z]{3,}[.…:]? (\{\} ?)+$/.test(s);

/** Every string and template literal of a JavaScript source (comments and regex literals skipped); templates give their fixed text with "{}". Pure. */
export function literals(src) {
  const out = []; let i = 0;
  const string = (q) => { let s = ""; for (i++; i < src.length && src[i] !== q; i++) s += src[i] === "\\" ? unescape(src[++i]) : src[i]; i++; return s; };
  const unescape = (c) => ({ n: " ", t: " ", r: " " })[c] ?? c;
  const template = () => { let s = ""; for (i++; i < src.length && src[i] !== "`"; ) { if (src[i] === "\\") { s += unescape(src[i + 1]); i += 2; } else if (src[i] === "$" && src[i + 1] === "{") { i += 2; code(true); s += "{}"; } else s += src[i++]; } i++; return s; };
  const code = (inHole) => {
    let depth = 0, last = "";
    while (i < src.length) {
      const c = src[i];
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") { i = src.indexOf("*/", i + 2) + 2; if (i < 2) i = src.length; continue; }
      if (c === "/" && (last === "" || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /(?:^|[^\w$.])(?:return|typeof|case|in|of|yield|await|delete|void|new|else)\s*$/.test(src.slice(Math.max(0, i - 12), i)))) { let set = false; for (i++; i < src.length && src[i] !== "\n"; i++) { if (src[i] === "\\") i++; else if (src[i] === "[") set = true; else if (src[i] === "]") set = false; else if (src[i] === "/" && !set) break; } i++; last = "a"; continue; }
      if (c === '"' || c === "'") { out.push(string(c)); last = "a"; continue; }
      if (c === "`") { out.push(template()); last = "a"; continue; }
      if (c === "{") depth++;
      if (c === "}") { if (inHole && depth === 0) { i++; return; } depth--; }
      if (!/\s/.test(c)) last = c;
      i++;
    }
  };
  code(false);
  return out;
}

/** The readable phrases of one source text. Pure. */
export function phrasesOfSource(src) {
  const found = new Set(scanSource(src).map((f) => norm(f.text)));
  for (const raw of literals(src)) { const s = norm(raw); if (s && !/<[a-z!/]/i.test(s) && READS(s)) found.add(s); }
  return [...found];
}
/** The strings under the given property names anywhere in a JSON value. Pure. */
export function phrasesOfData(value, keys, under = false, out = new Set()) {
  if (typeof value === "string") { if (under && /[A-Za-z]{2,}/.test(value)) out.add(norm(value)); }
  else if (Array.isArray(value)) for (const v of value) phrasesOfData(v, keys, under, out);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) phrasesOfData(v, keys, under || keys.includes(k), out);
  return [...out];
}

/** The text a static page shows, as the DOM pass sees it: text between tags and the attributes it swaps. What data-i18n keys fill, code and
 *  content marked data-no-translate are left out. Pure. */
export function phrasesOfHtml(html) {
  const src = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|code|svg)\b[\s\S]*?<\/\1>/g, "<x>").replace(/<(\w+)[^>]*\sdata-no-translate[^>]*>[\s\S]*?<\/\1>/g, "<x>");
  const out = new Set();
  const add = (t) => { const s = norm(t.replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")); if (/[A-Za-z]{3,}/.test(s)) out.add(s); };
  for (const tag of src.matchAll(/<\w[^>]*>/g)) for (const a of tag[0].matchAll(/\s(placeholder|title|aria-label|alt|data-tip)="([^"]*)"/g)) if (!tag[0].includes(`data-i18n-${a[1]}=`)) add(a[2]);
  for (const m of src.matchAll(/(<[^<>]*>)([^<>]+)(?=<)/g)) if (!m[1].includes("data-i18n=")) add(m[2]);
  return [...out];
}
/** The static page texts that no dictionary covers, whole or sentence by sentence. */
export function missingHtml({ files = [], known, ignore = [] }) {
  const have = new Set([...known].map(norm)), skip = ignore.map((x) => new RegExp(x));
  const has = (t) => have.has(t) || skip.some((re) => re.test(t));
  return [...new Set(files.flatMap((f) => phrasesOfHtml(readFileSync(f, "utf8"))))].filter((p) => {
    if (has(p)) return false;
    const bits = p.split(/(?<=[.!?…])\s+(?=[A-Z0-9"(])/);
    return !(bits.length > 1 && bits.every(has) && bySentence(p, (b) => (have.has(b) ? b : null)) !== null);
  });
}
export function allPhrases({ files = [], data = [], ignore = [] }) {
  const all = new Set();
  for (const f of files) for (const p of phrasesOfSource(readFileSync(f, "utf8"))) all.add(p);
  for (const d of data) for (const p of phrasesOfData(JSON.parse(readFileSync(d.file, "utf8")), d.keys)) all.add(p);
  const skip = ignore.map((s) => new RegExp(s));
  return [...all].filter((p) => !skip.some((re) => re.test(p)));
}
/** Phrases with no entry in `known` (the English keys of the dictionaries). */
export function missingPhrases({ known, ...opts }) {
  const have = new Set([...known].map(norm));
  return allPhrases(opts).filter((p) => !have.has(p));
}
