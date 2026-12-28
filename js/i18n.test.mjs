import { test } from "node:test";
import assert from "node:assert/strict";
import { createI18n, flatKeys, diffKeys, resolveLang, resolveTheme, LANGUAGES, localeOf } from "./i18n.mjs";
import { SHELL, shellGaps } from "./i18n-shell.mjs";
import { SUITE_CONFIG } from "./suite-config.mjs";

const dicts = { en: { hi: "Hello {name}", n: { one: "{n} item", other: "{n} items" }, only: "English only" }, nl: { hi: "Hallo {name}", n: { one: "{n} stuk", other: "{n} stuks" } } };
test("t: params, plural, fallback to English, missing report", () => {
  const i = createI18n({ lang: "nl", dicts });
  assert.equal(i.t("hi", { name: "Ada" }), "Hallo Ada");
  assert.equal(i.t("n", { n: 1 }), "1 stuk"); assert.equal(i.t("n", { n: 3 }), "3 stuks");
  assert.equal(i.t("only"), "English only"); assert.equal(i.t("nope"), "nope");
  assert.deepEqual(i.missing().sort(), ["en:nope", "nl:nope", "nl:only"]);
});
test("Intl formatting follows the chosen locale; unknown language falls back", () => {
  const nl = createI18n({ lang: "nl", dicts }), en = createI18n({ lang: "xx", dicts });
  assert.equal(en.lang, "en"); assert.equal(nl.locale, "nl-NL");
  assert.match(nl.num(1234.5), /1\.234,5/); assert.match(en.num(1234.5), /1,234\.5/);
  assert.match(nl.money(9.5), /9,50/); assert.match(nl.date("2026-12-22"), /dec/i);
});
test("keys: flat, diff, plural counts as one leaf", () => {
  assert.deepEqual(flatKeys(dicts.en), ["hi", "n", "only"]);
  assert.deepEqual(diffKeys(dicts.en, dicts.nl), { onlyA: ["only"], onlyB: [] });
});
test("resolveLang and resolveTheme: stored wins, then suite default, system follows the visitor", () => {
  assert.equal(resolveLang({ stored: "nl" }), "nl"); assert.equal(resolveLang({ stored: "fr", defaultLang: "system", browser: "nl-NL" }), "nl");
  assert.equal(resolveLang({ defaultLang: "system", browser: "de" }), "en"); assert.equal(resolveLang({ defaultLang: "en", browser: "nl" }), "en");
  assert.equal(resolveTheme({ stored: "light", defaultTheme: "dark" }), "light");
  assert.equal(resolveTheme({ defaultTheme: "system", osDark: false }), "light"); assert.equal(resolveTheme({ defaultTheme: "system", osDark: true }), "dark");
});
test("shell dictionary: every key in EN and NL, none empty", () => {
  assert.deepEqual(shellGaps(), { onlyA: [], onlyB: [] });
  for (const l of ["en", "nl"]) for (const [k, v] of Object.entries(SHELL[l])) assert.ok(String(v).trim(), `${l}.${k} is empty`);
});
test("suite config: defaults and offered languages are valid", () => {
  const codes = LANGUAGES.map((l) => l.code);
  for (const [s, c] of Object.entries(SUITE_CONFIG)) {
    assert.ok(["dark", "light", "system"].includes(c.defaultTheme), `${s} defaultTheme`);
    assert.ok(c.langs.length && c.langs.every((x) => codes.includes(x)), `${s} langs`);
    assert.ok(c.defaultLang === "system" || c.langs.includes(c.defaultLang), `${s} defaultLang`);
    assert.ok(localeOf(c.langs[0]));
  }
  assert.deepEqual(SUITE_CONFIG.monoframe.langs, ["en", "nl"]); assert.deepEqual(SUITE_CONFIG.personal.langs, ["en", "nl"]);
});

test("ago(days) uses Intl.RelativeTimeFormat in the active language", async () => {
  const { createI18n } = await import("./i18n.mjs");
  const i = createI18n({ lang: "nl", dicts: { en: {}, nl: {} } });
  assert.match(i.ago(100), /maanden geleden/);
  assert.match(i.ago(3), /dagen geleden/);
  i.setLang("en");
  assert.equal(i.ago(100), "3 months ago");
  assert.equal(i.ago(0), "today");
});

test("every personal app has its name and tagline in both languages", async () => {
  const { appWords } = await import("./i18n-shell.mjs");
  const { readFileSync } = await import("node:fs");
  const apps = JSON.parse(readFileSync(new URL("../apps.json", import.meta.url), "utf8")).apps.filter((a) => a.suite === "personal");
  for (const a of apps) assert.deepEqual(appWords(a, "en"), { name: a.name, tagline: a.tagline }, a.id);
  const nl = Object.fromEntries(apps.map((a) => [a.id, appWords(a, "nl").name]));
  assert.equal(nl.invoices, "Facturen");
  assert.equal(nl["home-inventory"], "Huisinventaris");
  for (const a of apps) assert.notEqual(appWords(a, "nl").tagline, a.tagline, a.id);
});
