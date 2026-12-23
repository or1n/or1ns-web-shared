import { test } from "node:test";
import assert from "node:assert/strict";
import { initialView, zoomAt, panBy, toPicture, loupeRect, fitView, zoomLabel } from "./zoom-loupe.mjs";
const size = { w: 800, h: 450 };
test("zoom keeps the point under the pointer, and never leaves the frame", () => {
  let v = zoomAt(initialView(), 2, 400, 225, size); assert.equal(v.z, 2);
  const p = toPicture(v, 400, 225); assert.ok(Math.abs(p.x - 400) < 1e-6 && Math.abs(p.y - 225) < 1e-6);
  v = zoomAt(initialView(), 2, 0, 0, size); assert.deepEqual([v.x, v.y], [0, 0]);
  v = zoomAt(initialView(), 2, 800, 450, size); assert.deepEqual([v.x, v.y], [-800, -450]);
  assert.equal(zoomAt(initialView(), 1000, 5, 5, size).z, 16); assert.equal(zoomAt(initialView(), 0.001, 5, 5, size).z, 1);
});
test("pan is clamped; reset is the initial view; label", () => {
  const v = zoomAt(initialView(), 4, 100, 100, size); const q = panBy(v, 99999, 99999, size); assert.deepEqual([q.x, q.y], [0, 0]); assert.deepEqual(fitView({ z: 1, x: -50, y: 20 }, size), initialView()); assert.equal(zoomLabel({ z: 2.54 }), "2.5x");
});
test("loupe square stays inside the picture", () => {
  assert.deepEqual(loupeRect(0, 0, 24, 100, 100), { x: 0, y: 0, s: 24 }); assert.deepEqual(loupeRect(100, 100, 24, 100, 100), { x: 76, y: 76, s: 24 }); assert.equal(loupeRect(5, 5, 24, 10, 10).s, 10);
});

test("the backing store follows the zoom up to a largest side", async () => {
  const { backingDensity } = await import("./zoom-loupe.mjs");
  assert.equal(backingDensity(1.5, 1, 700, 400), 1.5);
  assert.equal(backingDensity(1.5, 4, 700, 400), 4096 / 700);
  assert.equal(backingDensity(2, 2, 500, 300), 4);
  assert.equal(backingDensity(2, 4, 0, 0), 2);
});
