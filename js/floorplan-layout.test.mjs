import { test } from "node:test";
import assert from "node:assert/strict";
import { placeLabels, snapShift, boundsOf } from "./floorplan-layout.mjs";

test("labels move aside or are left out, forced ones always show", () => {
  const at = (id, priority, extra = {}) => ({ id, x: 0, y: 0, w: 10, h: 4, priority, ...extra });
  const got = placeLabels([at("a", 1), at("b", 3), at("c", 2), at("d", 0)]);
  assert.deepEqual(got.get("b"), [0, 0]);
  assert.equal(got.get("c")[1] > 4, true);
  assert.equal(got.get("a")[1] < -4, true);
  assert.equal(got.has("d"), false);
  assert.deepEqual(placeLabels([at("b", 3), at("d", 0, { force: true })]).get("d"), [0, 0]);
});

test("a dragged piece sticks to a near wall, not to a far one", () => {
  const wall = [0, 0, 100, 3000];
  assert.deepEqual(snapShift([140, 500, 740, 900], [wall]), [-40, 0]);
  assert.deepEqual(snapShift([300, 500, 900, 900], [wall]), [0, 0]);
  assert.deepEqual(snapShift([140, 5000, 740, 5400], [wall]), [0, 0]);
  assert.deepEqual(boundsOf([[3, 9], [1, 2]]), [1, 2, 3, 9]);
});
