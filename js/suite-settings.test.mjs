import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSettings, toDom, loadSuiteSettings, saveSuiteSettings, applySuiteSettings } from "./suite-settings.mjs";

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
const root = () => { const a = {}, p = {}; return { a, p, setAttribute: (k, v) => { a[k] = v; }, style: { setProperty: (k, v) => { p[k] = v; }, removeProperty: (k) => { delete p[k]; } } }; };

test("bad input falls back to the defaults", () => {
  assert.deepEqual(normalizeSettings(null), { density: "comfortable", motion: "on", nav: null, widthMode: "default", colors: {} });
  const s = normalizeSettings({ density: "huge", nav: "bottom", colors: { accent: "red;x", bad: "#ABC", nope: "#fff" } });
  assert.equal(s.density, "comfortable"); assert.equal(s.nav, null); assert.deepEqual(s.colors, { bad: "#abc" });
});
test("settings map to html attributes and tokens", () => {
  const d = toDom({ density: "compact", motion: "off", widthMode: "wide", nav: "right", colors: { accent: "#0c7a6d", surface: "#fff" } });
  assert.deepEqual(d.attrs, { "data-density": "compact", "data-motion": "off", "data-width-mode": "wide" });
  assert.deepEqual(d.vars, { "--accent": "#0c7a6d", "--panel": "#fff" }); assert.equal(d.nav, "right");
});
test("each suite keeps its own choice", () => {
  const st = store(), r = root();
  saveSuiteSettings("personal", { density: "compact", colors: { accent: "#123456" } }, { storage: st, root: r });
  assert.equal(r.a["data-density"], "compact"); assert.equal(r.p["--accent"], "#123456");
  assert.equal(loadSuiteSettings("monoframe", st).density, "comfortable");
  const r2 = root(); const s = applySuiteSettings("personal", { storage: st, root: r2 });
  assert.equal(s.colors.accent, "#123456"); assert.equal(r2.a["data-suite"], "personal"); assert.equal(r2.p["--accent"], "#123456");
});
test("clearing a colour removes the override", () => {
  const st = store(), r = root();
  saveSuiteSettings("msclassic", { colors: { accent: "#111111" } }, { storage: st, root: r });
  saveSuiteSettings("msclassic", { colors: {} }, { storage: st, root: r });
  assert.equal(r.p["--accent"], undefined);
});
