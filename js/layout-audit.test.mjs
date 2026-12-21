import test from "node:test";
import assert from "node:assert/strict";
import { overlapCount, charsPerLine, judgeRow } from "./layout-audit.mjs";

const box = (left, top, right, bottom) => ({ left, top, right, bottom });

test("side by side and nested boxes do not overlap", () => {
  assert.equal(overlapCount([box(0, 0, 100, 100), box(100, 0, 200, 100)]), 0);
  assert.equal(overlapCount([box(0, 0, 100, 100), box(10, 10, 50, 50)]), 0);
});
test("crossing boxes overlap once", () => {
  assert.equal(overlapCount([box(0, 0, 100, 100), box(50, 50, 150, 150)]), 1);
});
test("chars per line is capped by the text length", () => {
  assert.equal(charsPerLine(600, 7, 1000), 86);
  assert.equal(charsPerLine(600, 7, 40), 40);
  assert.equal(charsPerLine(600, 0, 40), 0);
});
test("judgeRow lists every failure", () => {
  assert.deepEqual(judgeRow({ hScroll: false, overlaps: 0, proseChars: 80, content: 1900 }), []);
  assert.equal(judgeRow({ hScroll: true, overlaps: 2, proseChars: 150, content: 2100 }).length, 4);
});
