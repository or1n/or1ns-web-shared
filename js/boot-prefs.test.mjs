// boot-prefs.js: the classic script that sets <html lang> and data-theme before first paint. Run in a fake document.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import vm from "node:vm";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "boot-prefs.js"), "utf8");
const run = ({ cookie = "", data = {}, nav = "en-US", light = false } = {}) => {
  const attrs = {}; const root = { lang: "", setAttribute: (k, v) => { attrs[k] = v; } };
  const document = { cookie, documentElement: root, currentScript: { dataset: data } };
  vm.runInNewContext(src, { document, navigator: { language: nav }, matchMedia: () => ({ matches: light }) });
  return { lang: root.lang, theme: attrs["data-theme"] };
};
test("is small and has no dependencies", () => { assert.ok(Buffer.byteLength(src) < 1024); assert.ok(!/\b(import|require|fetch)\b/.test(src)); });
test("cookies win", () => assert.deepEqual(run({ cookie: "a=1; suite_lang=nl; suite_theme=light", data: { lang: "en", theme: "dark" } }), { lang: "nl", theme: "light" }));
test("a bad cookie falls back to the page default", () => assert.deepEqual(run({ cookie: "suite_lang=fr; suite_theme=blue" }), { lang: "en", theme: "dark" }));
test("system language follows the browser, system theme the OS", () => {
  assert.deepEqual(run({ data: { lang: "system", theme: "system" }, nav: "nl-NL", light: true }), { lang: "nl", theme: "light" });
  assert.deepEqual(run({ data: { lang: "system" }, nav: "de-DE" }), { lang: "en", theme: "dark" });
});
// every Personal and Monoframe page loads it in the head, before the stylesheets
test("an English-only suite ignores a Dutch cookie but keeps the theme", () => assert.deepEqual(run({ cookie: "suite_lang=nl; suite_theme=light", data: { langs: "en", lang: "en", theme: "dark" } }), { lang: "en", theme: "light" }));
test("every Personal, Monoframe and MSClassic page references boot-prefs.js before its stylesheets", () => {
  const root = join(here, "..", "..");
  const pages = [join(root, "monoframe", "index.html"), ...["planner", "resume", "splitter", "home-inventory", "app-inventory"].map((a) => join(root, "apps", a, "index.html")), join(root, "mono-backoffice", "apps", "invoices", "index.html")].filter(existsSync);
  const ms = join(root, "msclassic", "apps");
  for (const d of [join(ms, "hub", "web"), join(ms, "maple-watch", "web")]) if (existsSync(d)) pages.push(...readdirSync(d).filter((f) => f.endsWith(".html")).map((f) => join(d, f)));
  for (const p of ["market/index.html", "nx-portfolio/index.html", "scroll-lab/index.html", "sin-builder/index.html", "sin-builder/planner.html", "sin-builder/workbook.html"]) if (existsSync(join(ms, p))) pages.push(join(ms, p));
  assert.ok(pages.length >= 1);
  for (const p of pages) {
    const h = readFileSync(p, "utf8"); const i = h.indexOf("/shared/js/boot-prefs.js"), c = h.indexOf('rel="stylesheet"');
    assert.ok(i > 0 && i < h.indexOf("</head>") && (c < 0 || i < c), `${p}: boot-prefs.js missing or after the stylesheets`);
  }
});
