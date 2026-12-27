import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickAdd } from "./quick-add.mjs";

test("a count can be typed before or after the name", () => {
  assert.deepEqual(parseQuickAdd("3x AA batteries"), { name: "AA batteries", qty: 3 });
  assert.deepEqual(parseQuickAdd("2 towels"), { name: "towels", qty: 2 });
  assert.deepEqual(parseQuickAdd("HDMI cable x4"), { name: "HDMI cable", qty: 4 });
  assert.deepEqual(parseQuickAdd("  Drill "), { name: "Drill", qty: 1 });
  assert.equal(parseQuickAdd("   "), null);
  assert.deepEqual(parseQuickAdd("0 cups"), null);
});
