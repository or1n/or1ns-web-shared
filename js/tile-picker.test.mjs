import { test } from "node:test";
import assert from "node:assert/strict";
import { stepTile } from "./tile-picker.mjs";

const L = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];
test("previous and next go round the list", () => {
  assert.equal(stepTile(L, "a", 1), "b");
  assert.equal(stepTile(L, "a", -1), "c");
  assert.equal(stepTile(L, "c", 1), "a");
  assert.equal(stepTile(L, "nope", 1), "b");
  assert.equal(stepTile([], "a", 1), "a");
});
