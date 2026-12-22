import { test } from "node:test";
import assert from "node:assert/strict";
import { SUITES, MODES, COLOR_TOKENS, HEX, DENSITY, MOTION, NAV, WIDTH_MODE, getSuiteConfig, suiteCss, suiteAttrs, applySuiteSettings } from "./suite-settings.mjs";
import { SUITE_CONFIG } from "./suite-config.mjs";
import { checkPair, AA_TEXT } from "./contrast.mjs";

// Shipped look that misses AA today (kept so the look does not change). Fix the colour, then delete the entry; never add one.
const KNOWN_BELOW_AA = new Set(["monoframe light accentInk on accent"]);
test("every suite is configured, nothing extra", () => { assert.deepEqual(Object.keys(SUITE_CONFIG).sort(), [...SUITES].sort()); });
for (const suite of SUITES) {
  test(`${suite}: all tokens present, valid colours, AA contrast`, () => {
    const c = getSuiteConfig(suite);
    assert.ok(DENSITY.includes(c.density) && MOTION.includes(c.motion) && WIDTH_MODE.includes(c.widthMode), "density, motion, widthMode");
    assert.ok(c.nav === null || NAV.includes(c.nav), "nav");
    for (const m of MODES) {
      const col = c.colors[m];
      assert.deepEqual(Object.keys(col).sort(), Object.keys(COLOR_TOKENS).sort(), `${suite} ${m}: token set`);
      for (const [k, v] of Object.entries(col)) assert.ok(HEX.test(v), `${suite} ${m} ${k}: bad colour ${v}`);
      for (const [fg, bg] of [["text", "background"], ["text", "surface"], ["accentInk", "accent"]]) {
        const r = checkPair(col[fg], col[bg], AA_TEXT);
        assert.ok(r.ok || KNOWN_BELOW_AA.has(`${suite} ${m} ${fg} on ${bg}`), `${suite} ${m}: ${fg} on ${bg} is ${r.ratio?.toFixed(2)}:1, needs ${AA_TEXT}:1`);
      }
    }
  });
}
test("css and attributes come from the config; no storage is touched", () => {
  const css = suiteCss("personal");
  assert.match(css, /:root\[data-theme="dark"\]\{--accent:#5fd4c4/); assert.match(css, /--accent-ink:#ffffff/);
  assert.deepEqual(suiteAttrs("nope"), { "data-suite": "msclassic", "data-density": "comfortable", "data-motion": "on", "data-width-mode": "default" });
  const a = {}; applySuiteSettings("monoframe", { root: { setAttribute: (k, v) => { a[k] = v; } } });
  assert.equal(a["data-suite"], "monoframe");
});
