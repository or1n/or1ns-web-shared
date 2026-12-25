import test from "node:test";
import assert from "node:assert/strict";
import { toggled } from "./toggle-chips.mjs";

test("clicking switches one off and back on; none or all means everything", () => {
  const all = ["a", "b", "c"];
  assert.deepEqual(toggled(all, [], "b"), ["a", "c"]);
  assert.deepEqual(toggled(all, ["a", "c"], "b"), []);
  assert.deepEqual(toggled(all, ["a"], "a"), []);
});
