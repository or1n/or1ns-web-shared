import { test } from "node:test";
import assert from "node:assert/strict";
import { offsetDelta, clampScroll } from "./keep-position.mjs";

test("no move inside 1 px gives no scroll", () => {
  assert.deepEqual(offsetDelta({ top: 100, left: 10 }, { top: 101, left: 10 }), { dy: 0, dx: 0 });
  assert.deepEqual(offsetDelta({ top: 100, left: 10 }, { top: 99, left: 9.5 }), { dy: 0, dx: 0 });
});
test("a move gives the amount to scroll by", () => {
  assert.deepEqual(offsetDelta({ top: 100, left: 10 }, { top: 140, left: 10 }), { dy: 40, dx: 0 });
  assert.deepEqual(offsetDelta({ top: 100, left: 10 }, { top: 60, left: 30 }), { dy: -40, dx: 20 });
});
test("clampScroll stays within reach", () => {
  assert.equal(clampScroll(-5, 300), 0);
  assert.equal(clampScroll(500, 300), 300);
  assert.equal(clampScroll(120, 300), 120);
});
