import { test } from "node:test";
import assert from "node:assert/strict";
import { weld, subtract, rectOfPoly, touchesRooms, toggleFocus } from "./floorplan-walls.mjs";
import { facesOf, projector, paintOrder } from "./floorplan-3d.mjs";

const wall = (x0, y0, x1, y1, z0 = 0, z1 = 2500, id = "wall-0") => ({ kind: "wall", id, z0, z1, poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const area = (p) => (p[1][0] - p[0][0]) * (p[2][1] - p[1][1]);

test("ranges and rectangles", () => {
  assert.deepEqual(subtract([0, 100], [[20, 40], [90, 200]]), [[0, 20], [40, 90]]);
  assert.deepEqual(subtract([0, 100], [[0, 100]]), []);
  assert.deepEqual(rectOfPoly([[0, 0], [10, 0], [10, 5], [0, 5]]), [0, 0, 10, 5]);
  assert.equal(rectOfPoly([[0, 0], [10, 2], [10, 5], [0, 5]]), null);
});

test("an overlapping corner is welded into cells that only touch", () => {
  const out = weld([wall(0, 0, 1000, 100), wall(0, 0, 100, 1000)]);
  assert.equal(out.reduce((s, c) => s + area(c.poly), 0), 1000 * 100 + 900 * 100);
  const corner = out.find((c) => c.poly[0][0] === 0 && c.poly[0][1] === 0);
  // The corner cell is open to the south and the west only; its neighbours cover the other two sides.
  assert.deepEqual(corner.sides.map((s) => s.length), [1, 0, 0, 1]);
  // No line where the wall runs on (end of the south face towards the east), one at the outer corner.
  assert.deepEqual(corner.sides[0][0].ends, [[[0, 2500]], []]);
});

test("a sill under a window leaves the wall face whole and draws the reveal only", () => {
  const out = weld([wall(0, 0, 500, 100), wall(500, 0, 900, 100, 0, 900, "w-sill"), wall(900, 0, 1400, 100)]);
  const left = out.find((c) => c.poly[0][0] === 0);
  assert.deepEqual(left.sides[0][0].ends[1], [[900, 2500]]);
  assert.deepEqual(left.sides[1].map((p) => [p.z0, p.z1]), [[900, 2500]]);
  const faces = facesOf(left, projector({ pitch: 50, yaw: -30 }));
  assert.ok(faces.every((f) => Array.isArray(f.edges)));
  assert.equal(paintOrder(out, projector({ pitch: 50, yaw: 40 })).length, out.length);
});

test("focus keeps a room's own walls and toggles rooms", () => {
  const rooms = [{ poly: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] }];
  assert.equal(touchesRooms([[-100, 0], [0, 1000]], rooms), true);
  assert.equal(touchesRooms([[400, 400]], rooms), true);
  assert.equal(touchesRooms([[1500, 0], [1600, 100]], rooms), false);
  const all = ["a", "b", "c"];
  assert.deepEqual(toggleFocus([], "a", all), ["a"]);
  assert.deepEqual(toggleFocus(["a"], "b", all), ["a", "b"]);
  assert.deepEqual(toggleFocus(["a", "b"], "c", all), []);
  assert.deepEqual(toggleFocus(["a"], "a", all), []);
});
