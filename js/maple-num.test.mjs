import { test } from "node:test";
import assert from "node:assert/strict";
import { digitsOf } from "./maple-num.mjs";
test("digitsOf accepts plain integers only", () => {
  assert.deepEqual(digitsOf(407), ["4", "0", "7"]);
  assert.deepEqual(digitsOf("12.5"), []);
  assert.deepEqual(digitsOf(-3), []);
  assert.deepEqual(digitsOf(""), []);
});
