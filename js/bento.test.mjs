import "./no-dom.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { esc, fmt, meso, pct, signed, ago, ageClass } from "./bento.mjs";

test("number and text helpers", () => {
  assert.equal(esc(`<a b="'&">`), "&lt;a b=&quot;&#39;&amp;&quot;&gt;");
  assert.equal(fmt(null), "—");
  assert.equal(meso(1500), "🪙 1.5K");
  assert.equal(meso(2_500_000_000), "🪙 2.5B");
  assert.equal(meso(NaN), "🪙 —");
  assert.equal(pct(0.5), "50%");
  assert.equal(signed(2), "+2");
});
test("ages", () => {
  assert.equal(ago("nonsense"), "never");
  assert.equal(ago(new Date().toISOString()), "just now");
  assert.equal(ago(new Date(Date.now() - 3 * 3600e3).toISOString()), "3 h ago");
  assert.equal(ageClass(new Date(Date.now() - 24 * 3600e3).toISOString()), "aging");
  assert.equal(ageClass(""), "stale");
});
