import { test } from "node:test";
import assert from "node:assert/strict";
import { nudged, offsetWords } from "./nudge-pad.mjs";

test("arrows move one step, ten with shift, inside the limits", () => {
  assert.deepEqual(nudged(0, 0, "ArrowLeft", false, -200, 200), [-1, 0]);
  assert.deepEqual(nudged(0, 0, "ArrowDown", true, -200, 200), [0, 10]);
  assert.deepEqual(nudged(199, 0, "ArrowRight", true, -200, 200), [200, 0]);
  assert.equal(nudged(0, 0, "a", false, -200, 200), null);
});
test("the offset in words", () => {
  assert.equal(offsetWords(0, 0), "in its own place");
  assert.equal(offsetWords(3, -2), "3 right, 2 up");
  assert.equal(offsetWords(-1, 4), "1 left, 4 down");
});
