import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const T = JSON.parse(readFileSync(new URL("./maple.tokens.json", import.meta.url), "utf8"));
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("every colour token has a dark and a light value", () => {
  for (const [k, v] of Object.entries(T.color)) { assert.match(v.dark, /^#[0-9a-f]{6}$/i, k); assert.match(v.light, /^#[0-9a-f]{6}$/i, k); }
});
test("text colours reach 4.5:1 on their surfaces in both themes", () => {
  for (const m of ["dark", "light"]) {
    assert.ok(ratio(T.color.ink[m], T.color.surface[m]) >= 4.5, `ink on surface ${m}`);
    assert.ok(ratio(T.color.ink[m], T.color.bg[m]) >= 4.5, `ink on bg ${m}`);
    assert.ok(ratio(T.color["ink-muted"][m], T.color.surface[m]) >= 4.5, `muted on surface ${m}`);
    assert.ok(ratio(T.color["accent-ink"][m], T.color.accent[m]) >= 4.5, `accent-ink on accent ${m}`);
  }
});
test("square corners", () => assert.equal(T.size.radius, 0));
