import { test } from "node:test";
import assert from "node:assert/strict";
import { selectKey, SELECT_LABELS } from "./floorplan-selectbar.mjs";

test("Delete removes, Escape lets go, other keys are left alone", () => {
  assert.equal(selectKey("Delete"), "delete");
  assert.equal(selectKey("Escape"), "deselect");
  assert.equal(selectKey("a"), null);
  assert.ok(Object.values(SELECT_LABELS).every(Boolean));
});
