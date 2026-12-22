import { test } from "node:test";
import assert from "node:assert/strict";
import { windowRange, layoutPieces, moveRow, scrollToRow, missingRange } from "./table-window.mjs";
import { filterRows } from "./table-math.mjs";

test("window covers the view plus overscan, start is even, spacers add up", () => {
  const w = windowRange({ count: 10000, rowH: 30, scrollTop: 3000, viewH: 600, overscan: 5 });
  assert.equal(w.start % 2, 0);
  assert.ok(w.start <= 100 - 5 && w.end >= 120 + 5);
  assert.equal(w.padTop + (w.end - w.start) * 30 + w.padBottom, 10000 * 30);
  assert.ok(w.end - w.start < 60);
});

test("window at the ends and when empty", () => {
  assert.deepEqual(windowRange({ count: 0, rowH: 30, scrollTop: 0, viewH: 600 }), { start: 0, end: 0, padTop: 0, padBottom: 0 });
  const w = windowRange({ count: 50, rowH: 30, scrollTop: 99999, viewH: 600 });
  assert.equal(w.end, 50); assert.equal(w.padBottom, 0);
});

test("a pinned row outside the window stays, total height unchanged", () => {
  const w = { start: 100, end: 120, count: 1000, rowH: 10 };
  for (const pin of [3, 500, null, 105]) {
    const p = layoutPieces(w, pin);
    const h = p.reduce((s, x) => s + ("pad" in x ? x.pad : 10), 0);
    assert.equal(h, 10000);
    assert.equal(p.some((x) => x.i === pin), pin != null);
  }
});

test("keys move rows within bounds", () => {
  assert.equal(moveRow("ArrowDown", 4, 5, 10), 4);
  assert.equal(moveRow("ArrowUp", 0, 5, 10), 0);
  assert.equal(moveRow("PageDown", 0, 100, 10), 9);
  assert.equal(moveRow("End", 0, 100, 10), 99);
  assert.equal(moveRow("a", 0, 100, 10), null);
});

test("scrollToRow moves the least", () => {
  const o = { rowH: 10, scrollTop: 100, viewH: 200, headH: 20 };
  assert.equal(scrollToRow(12, o), 100);
  assert.equal(scrollToRow(5, o), 50);
  assert.equal(scrollToRow(40, o), 230);
});

test("missingRange for server paged rows", () => {
  assert.equal(missingRange(0, 50, 100), null);
  assert.deepEqual(missingRange(90, 150, 100), { start: 100, end: 150 });
});

test("filterRows matches text and picks", () => {
  const cols = [{ key: "n" }, { key: "t" }];
  const rows = [{ n: "Blue", t: "a" }, { n: "Red", t: "b" }, { n: "Bluer", t: "b" }];
  assert.equal(filterRows(cols, rows, "blue").length, 2);
  assert.equal(filterRows(cols, rows, "blue", [[1, "b"]]).length, 1);
  assert.equal(filterRows(cols, rows), rows);
});

test("overscanFor: half a screen of extra rows, never fewer than the base", async () => {
  const { overscanFor } = await import("./table-window.mjs");
  assert.equal(overscanFor(600, 30), 10);
  assert.equal(overscanFor(200, 30), 8);
  assert.equal(overscanFor(0, 30), 8);
});

test("rescaleTop: the scroll position only moves when the row height changed", async () => {
  const { rescaleTop } = await import("./table-window.mjs");
  assert.equal(rescaleTop(1234, 34, 34.2), 1234);
  assert.equal(rescaleTop(1234, 0, 30), 1234);
  assert.equal(rescaleTop(340, 34, 40), 400);
});
