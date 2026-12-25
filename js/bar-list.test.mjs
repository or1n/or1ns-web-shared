import { test } from "node:test";
import assert from "node:assert/strict";
import { barWidths, barList } from "./bar-list.mjs";

test("bars are scaled to the largest absolute value of the whole list", () => {
  assert.deepEqual(barWidths([{ label: "a", values: [{ value: 50, text: "" }, { value: -200, text: "" }] }, { label: "b", values: [{ value: 100, text: "" }] }]), [[25, 100], [50]]);
});
test("nothing to scale gives empty bars", () => {
  assert.deepEqual(barWidths([{ label: "a", values: [{ value: 0, text: "" }] }]), [[0]]);
  assert.ok(barList({ items: [] }));
});
