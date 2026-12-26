// An app's page strings on the shared i18n module: keyed dictionaries { en, nl } in the app's js/i18n-strings.mjs, drawn with t("key").
//   // js/i18n.mjs of an app
//   import { appI18n, startDomTranslation } from "/shared/js/i18n-app.mjs";
//   import { STRINGS } from "./i18n-strings.mjs";
//   export const { t, i18n, words } = appI18n(STRINGS);
//   await startDomTranslation({ t, words, patterns, skip: [".user-text"] });   // static markup and strings that carry their own numbers
// The language is the suite's: <html lang>, set before first paint by boot-prefs.js from the suite_lang cookie. t() reads it at call time,
// so a page drawn after a switch is already in the new language; text drawn before is swapped by the DOM pass (i18n-dom.mjs).
// Works in Node tests too (no document: English).
import { createI18n, localeOf } from "./i18n.mjs";

const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const current = () => (globalThis.document?.documentElement?.lang === "nl" ? "nl" : "en");

/** Base-language text -> the other language's text for every plain (non-plural) key; what the DOM pass swaps. Pure. */
export function pairsOf(strings, base = "en") {
  const other = base === "en" ? "nl" : "en", out = {};
  for (const [k, from] of Object.entries(strings[base])) { const to = strings[other]?.[k]; if (typeof from === "string" && typeof to === "string") out[norm(from)] = to; }
  return out;
}

/** @param {Record<string, any>} strings @param {{ base?: "en" | "nl" }} [options] base: the language the static markup is written in (Resume Builder: nl) */
export function appI18n(strings, { base = "en" } = {}) {
  const i18n = createI18n({ lang: current(), dicts: strings });
  const t = (key, params) => { i18n.setLang(current()); return i18n.t(key, params); };
  /** Intl locale of the chosen language (nl-NL or en-GB) for dates, numbers and money. */
  const locale = () => localeOf(current());
  /** A translator that stays in one language, for content with its own language switch (a trip, a document). */
  const forLang = (lang) => { const d = createI18n({ lang, dicts: strings }); return { t: (key, params) => d.t(key, params), locale: () => localeOf(lang) }; };
  return { t, i18n, locale, forLang, words: pairsOf(strings, base) };
}

/** Starts the DOM pass (browser only): swaps English text that was written into static markup or built with numbers. */
export async function startDomTranslation(opts) {
  if (!globalThis.document) return null;
  const { translatePage } = await import("./i18n-dom.mjs");
  if (opts?.t) applyStatic(opts.t);
  return translatePage({ base: "en", ...opts });
}

/** Static markup: <el data-i18n="key">text</el> gets t(key) as its text, <el data-i18n-title="key"> (also aria-label, placeholder, alt) as that attribute. Run once at start (browser only). */
export function applyStatic(t, root = globalThis.document) {
  if (!root?.querySelectorAll) return 0; let n = 0;
  for (const el of root.querySelectorAll("[data-i18n]")) { el.textContent = t(el.getAttribute("data-i18n")); n++; }
  for (const el of root.querySelectorAll("*")) for (const a of el.getAttributeNames?.() ?? []) {
    const m = a.match(/^data-i18n-(title|aria-label|placeholder|alt)$/); if (m) { el.setAttribute(m[1], t(el.getAttribute(a))); n++; }
  }
  return n;
}

/** An app that draws its text once: reload when the suite language changes (the suite bar flips <html lang> and sends suite:prefs). */
export function watchLang() {
  const first = current();
  globalThis.addEventListener?.("suite:prefs", () => { if (current() !== first) location.reload(); });
}
