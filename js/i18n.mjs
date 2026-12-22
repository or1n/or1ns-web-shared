// One i18n module for every suite (Monoframe, Personal, MSClassic). DOM-free except applyHtmlLang; tested in i18n.test.mjs.
//   import { createI18n, LANGUAGES } from "/shared/js/i18n.mjs";
//   const i = createI18n({ lang: "nl", dicts: { en: { hi: "Hello {name}", items: { one: "{n} item", other: "{n} items" } }, nl: { hi: "Hallo {name}" } } });
//   i.t("hi", { name: "Ada" })      -> "Hallo Ada"
//   i.t("items", { n: 2 })          -> falls back to English when NL lacks the key: "2 items"
//   i.num(1234.5) / i.date(d) / i.money(9.5, "EUR")   Intl with the chosen locale (nl-NL or en-GB)
// Rules: English is the source and the fallback; a key missing in the chosen language is reported (i.missing()) and shows English,
// never the bare key unless English lacks it too. Plural values are { zero?, one, other } objects picked by Intl.PluralRules.
// Dictionaries live next to each app's pages (monoframe/js/content.mjs) or in shared/js/i18n-shell.mjs for the shell strings.
export const LANGUAGES = Object.freeze([
  { code: "en", locale: "en-GB", name: "English", short: "EN" },
  { code: "nl", locale: "nl-NL", name: "Nederlands", short: "NL" },
]);
export const localeOf = (lang) => (LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0]).locale;
export const isLang = (l) => LANGUAGES.some((x) => x.code === l);

/** Every dotted key of a nested dictionary; a plural object ({one, other}) and an array count as one leaf. Pure. */
export function flatKeys(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    const plural = v && typeof v === "object" && !Array.isArray(v) && ("other" in v) && Object.keys(v).every((x) => ["zero", "one", "two", "few", "many", "other"].includes(x));
    if (v && typeof v === "object" && !Array.isArray(v) && !plural) out.push(...flatKeys(v, key)); else out.push(key);
  }
  return out;
}
const dig = (obj, key) => (obj != null && Object.hasOwn(obj, key) ? obj[key] : key.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj));   // a flat dotted key ("doc.title") wins over a nested path

/** Compares two dictionaries: keys only in `a`, only in `b`. Pure, for tests. */
export function diffKeys(a, b) {
  const A = new Set(flatKeys(a)), B = new Set(flatKeys(b));
  return { onlyA: [...A].filter((k) => !B.has(k)), onlyB: [...B].filter((k) => !A.has(k)) };
}

/** @param {{ lang?: string, dicts: Record<string, any>, fallback?: string }} o */
export function createI18n({ lang = "en", dicts, fallback = "en" }) {
  let cur = isLang(lang) ? lang : fallback;
  const gaps = new Set();
  const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => (p && k in p ? String(p[k]) : m));
  const api = {
    get lang() { return cur; },
    get locale() { return localeOf(cur); },
    languages: LANGUAGES,
    setLang(l) { if (isLang(l)) cur = l; return cur; },
    t(key, params) {
      let v = dig(dicts[cur], key);
      if (v === undefined) { if (cur !== fallback) gaps.add(`${cur}:${key}`); v = dig(dicts[fallback], key); }
      if (v === undefined) { gaps.add(`${fallback}:${key}`); return key; }
      if (v && typeof v === "object" && !Array.isArray(v)) {
        const n = Number(params?.n ?? 0);
        const cat = n === 0 && "zero" in v ? "zero" : new Intl.PluralRules(api.locale).select(n);
        v = v[cat] ?? v.other;
      }
      return Array.isArray(v) ? v.map((x) => fill(x, params)) : fill(v, params);
    },
    /** keys that fell back to English (or were missing everywhere) so far, as "lang:key" */
    missing: () => [...gaps],
    num: (n, opts) => new Intl.NumberFormat(api.locale, opts).format(n),
    date: (d, opts = /** @type {Intl.DateTimeFormatOptions} */ ({ dateStyle: "medium" })) => new Intl.DateTimeFormat(api.locale, opts).format(d instanceof Date ? d : new Date(d)),
    /** "11 months ago" / "2 dagen geleden" from a number of days (past), in the active language */
    ago(days) {
      const rf = new Intl.RelativeTimeFormat(api.locale, { numeric: "auto" });
      return days < 1 ? rf.format(0, "day") : days < 45 ? rf.format(-Math.round(days), "day") : days < 600 ? rf.format(-Math.round(days / 30.4), "month") : rf.format(-Math.round(days / 365.25 * 10) / 10, "year");
    },
    money: (n, currency = "EUR") => new Intl.NumberFormat(api.locale, { style: "currency", currency }).format(n),
  };
  return api;
}

/** Puts the language on <html lang> (and dir). Call before first paint to avoid a flash of the wrong language. */
export function applyHtmlLang(lang, root = globalThis.document?.documentElement) {
  if (root) { root.lang = isLang(lang) ? lang : "en"; root.dir = "ltr"; }
}

/** Which language a visitor gets: the stored choice, else the suite default (or the browser language when the default is "system"), else English. Pure. */
export function resolveLang({ stored = null, defaultLang = "en", offered = LANGUAGES.map((l) => l.code), browser = "en" } = {}) {
  if (stored && offered.includes(stored)) return stored;
  const b = String(browser).slice(0, 2).toLowerCase();
  if (defaultLang === "system") return offered.includes(b) ? b : offered[0];
  return offered.includes(defaultLang) ? defaultLang : offered[0];
}
/** Which theme a visitor gets: the stored choice, else the suite default ("system" follows the operating system). Pure. */
export function resolveTheme({ stored = null, defaultTheme = "dark", osDark = true } = {}) {
  if (stored === "light" || stored === "dark") return stored;
  if (defaultTheme === "system") return osDark ? "dark" : "light";
  return defaultTheme === "light" ? "light" : "dark";
}
