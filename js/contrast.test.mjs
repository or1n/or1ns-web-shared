import { test } from "node:test";
import assert from "node:assert/strict";
import { contrastRatio, checkPair, parseColor } from "./contrast.mjs";
test("black on white is 21:1, same colour is 1:1", () => {
  assert.equal(Math.round(contrastRatio("#000", "#ffffff")), 21);
  assert.equal(contrastRatio("#777", "#777"), 1);
});
test("AA threshold 4.5", () => {
  assert.equal(checkPair("#767676", "#fff").ok, true);
  assert.equal(checkPair("#777777", "#fff").ok, false);
  assert.equal(checkPair("nonsense", "#fff").ok, true);
});
test("parses hex and rgb()", () => { assert.deepEqual(parseColor("rgb(1, 2, 3)"), [1, 2, 3]); assert.deepEqual(parseColor("#abc"), [170, 187, 204]); assert.equal(parseColor("red"), null); });
