import test from "node:test";
import assert from "node:assert/strict";
import { reportWidths, columnLayout } from "./report-sheet.mjs";

test("bar widths are relative to the largest value", () => {
  assert.deepEqual(reportWidths([{ value: 5 }, { value: -10 }]), [50, 100]);
  assert.deepEqual(reportWidths([{ value: 0 }]), [0]);
});

test("columns stay inside the box and the largest fills the plot", () => {
  const out = columnLayout([{ label: "a", values: [10, 5] }, { label: "b", values: [0, 0] }]);
  assert.equal(out.length, 2);
  assert.ok(out.every((g) => g.rects.every((r) => r.x >= 0 && r.x + r.width <= 700 && r.y >= 0 && r.y + r.height <= 150)));
  assert.equal(out[0].rects[0].height, 2 * out[0].rects[1].height);
});
