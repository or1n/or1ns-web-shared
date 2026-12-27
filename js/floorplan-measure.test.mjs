import { test } from "node:test";
import assert from "node:assert/strict";
import { clearances, snapPoint, chain, edgesOf, cm } from "./floorplan-measure.mjs";

const box = [1000, 1000, 2000, 1500];

test("clearances reach the nearest wall or neighbour beside each side", () => {
  const found = clearances(box, [[0, 0, 100, 4000], [2500, 1200, 3000, 1300], [3900, 0, 4000, 4000], [1000, 2000, 1400, 2100], [5000, 5000, 6000, 6000]]);
  assert.deepEqual(found.map((c) => [c.side, c.mm]), [["left", 900], ["right", 500], ["top", 500]]);
  assert.deepEqual(found[1].from, [2000, 1250]);
  assert.deepEqual(found[1].to, [2500, 1250]);
});

test("touching is 0, overlapping and too far are left out", () => {
  assert.equal(clearances(box, [[2000, 1000, 2100, 1500]])[0].mm, 0);
  assert.deepEqual(clearances(box, [[1500, 1100, 2500, 1200]]), []);
  assert.deepEqual(clearances(box, [[9000, 1000, 9100, 1500]], 1000), []);
});

test("a click snaps to a corner first, then to an edge", () => {
  const segments = edgesOf([[[0, 0], [1000, 0], [1000, 1000], [0, 1000]]]);
  assert.deepEqual(snapPoint([40, 30], segments), { point: [0, 0], snapped: "corner" });
  assert.deepEqual(snapPoint([500, 60], segments), { point: [500, 0], snapped: "edge" });
  assert.deepEqual(snapPoint([500, 500], segments), { point: [500, 500], snapped: null });
});

test("a chain has parts and a total", () => {
  const c = chain([[0, 0], [300, 400], [300, 1400]]);
  assert.deepEqual(c.parts.map((p) => p.mm), [500, 1000]);
  assert.equal(c.total, 1500);
  assert.equal(cm(c.total), "150 cm");
});
