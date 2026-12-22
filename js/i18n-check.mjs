// Checks for an app's keyed dictionaries and its templates (Node, used by the apps' tests/i18n.test.mjs).
//   import { checkApp } from "/shared/js/i18n-check.mjs";   (relative path in the app's tests)
//   const problems = checkApp({ strings: STRINGS, dir: "../js", allowlistFile: "./i18n-allowlist.json", skip: ["demo.mjs"] });  // [] when fine
// 1 every key exists in EN and NL; 2 the {placeholders} and the plural shape are the same in both; 3 no key is unused (a quoted \"key\" such as t(\"key\") or data-i18n=\"key\" in the sources);
// 4 no new hard-coded English user-visible text in html`` templates or UI sinks: the allowlist file lists the legacy fragments per file with a count and may only shrink
// (set I18N_WRITE_ALLOWLIST=1 to rewrite it after fixing strings; it refuses to grow).
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { flatKeys } from "./i18n.mjs";
import { scanSource, tally } from "./i18n-scan.mjs";

const dig = (o, k) => k.split(".").reduce((x, p) => (x == null ? undefined : x[p]), o);
const holders = (v) => { const out = new Set(); const walk = (x) => { if (typeof x === "string") for (const m of x.matchAll(/\{(\w+)\}/g)) out.add(m[1]); else if (x && typeof x === "object") Object.values(x).forEach(walk); }; walk(v); return [...out].sort().join(","); };
const shape = (v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().join("/") : Array.isArray(v) ? `list${v.length}` : "text");

/** Dictionary problems: missing keys, placeholder or plural-shape differences. Pure. */
export function dictProblems(strings) {
  const out = []; const en = new Set(flatKeys(strings.en)), nl = new Set(flatKeys(strings.nl));
  for (const k of en) if (!nl.has(k)) out.push(`missing in nl: ${k}`);
  for (const k of nl) if (!en.has(k)) out.push(`missing in en: ${k}`);
  for (const k of en) if (nl.has(k)) {
    const a = dig(strings.en, k), b = dig(strings.nl, k);
    if (holders(a) !== holders(b)) out.push(`placeholders differ: ${k} (en {${holders(a)}} nl {${holders(b)}})`);
    if (shape(a) !== shape(b)) out.push(`plural shape differs: ${k} (en ${shape(a)} nl ${shape(b)})`);
    if (typeof a === "string" && !a.trim()) out.push(`empty en: ${k}`);
    if (typeof b === "string" && !b.trim()) out.push(`empty nl: ${k}`);
  }
  return out;
}
/** Keys never referenced: as a quoted "key" (t("key"), tl("key"), tr("key"), a table of keys), as data-i18n="key", or as the start of a template key (`ui.theme.${x}`). Pure over the given source texts. */
export function unusedKeys(strings, sources) {
  const all = sources.join("\n"); const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return flatKeys(strings.en).filter((k) => {
    if (new RegExp(`["'\`]${esc(k)}["'\`]`).test(all)) return false;
    const dot = k.lastIndexOf("."); if (dot > 0 && all.includes(k.slice(0, dot + 1) + "${")) return false;
    return true;
  });
}
export const listSources = (dir, skip = [], subdirs = []) => [...readdirSync(dir).filter((f) => f.endsWith(".mjs") && !/^i18n/.test(f) && !skip.includes(f)).map((f) => join(dir, f)), ...subdirs.flatMap((d) => existsSync(join(dir, d)) ? listSources(join(dir, d), skip) : [])];

export function checkApp({ strings, dir, allowlistFile, skip = ["demo.mjs", "seed.mjs"], sinks = [], domOnlyKeys = [], subdirs = [] }) {
  const problems = [...dictProblems(strings)];
  const files = listSources(dir, skip, subdirs); const texts = files.map((f) => readFileSync(f, "utf8"));
  const allSources = [dir, ...subdirs.map((d) => join(dir, d))].filter(existsSync).flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".mjs")).map((f) => readFileSync(join(d, f), "utf8"))).concat(existsSync(join(dir, "..", "index.html")) ? [readFileSync(join(dir, "..", "index.html"), "utf8")] : []);
  for (const k of unusedKeys(strings, allSources)) if (!domOnlyKeys.includes(k)) problems.push(`unused key: ${k}`);
  const now = {}; files.forEach((f, i) => { const name = f.slice(dir.length + 1).replace(/\\/g, "/"); const t = tally(scanSource(texts[i], { file: name, sinks })); if (Object.keys(t).length) now[name] = t; });
  const allowed = existsSync(allowlistFile) ? JSON.parse(readFileSync(allowlistFile, "utf8")) : {};
  if (process.env.I18N_WRITE_ALLOWLIST === "1") {
    for (const [f, t] of Object.entries(now)) for (const [x, n] of Object.entries(t)) if ((allowed[f]?.[x] ?? 0) < n && Object.keys(allowed).length) problems.push(`allowlist may not grow: ${f}: ${JSON.stringify(x).slice(0, 80)}`);
    if (!problems.length || Object.keys(allowed).length === 0) writeFileSync(allowlistFile, JSON.stringify(now, null, 1) + "\n");
    return problems;
  }
  for (const [f, t] of Object.entries(now)) for (const [x, n] of Object.entries(t)) if ((allowed[f]?.[x] ?? 0) < n) problems.push(`hard-coded English in ${f}: ${JSON.stringify(x).slice(0, 90)} - use t("key") and add it to EN and NL`);
  for (const [f, t] of Object.entries(allowed)) for (const [x, n] of Object.entries(t)) if ((now[f]?.[x] ?? 0) < n) problems.push(`allowlist entry no longer needed (lower it: I18N_WRITE_ALLOWLIST=1): ${f}: ${JSON.stringify(x).slice(0, 80)}`);
  return problems;
}
