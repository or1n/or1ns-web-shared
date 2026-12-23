import { test } from "node:test";
import assert from "node:assert/strict";
import { rowStep } from "./wheel-row.mjs";

test("the wheel moves the row and stops at its ends", () => {
  const row = { scrollLeft: 0, scrollWidth: 500, clientWidth: 200 };
  assert.equal(rowStep(row, 100), 100); assert.equal(rowStep(row, -100), 0);
  assert.equal(rowStep({ ...row, scrollLeft: 280 }, 100), 20); assert.equal(rowStep({ scrollLeft: 0, scrollWidth: 100, clientWidth: 200 }, 100), 0);
});
