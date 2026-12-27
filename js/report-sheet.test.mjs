import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reportWidths, columnLayout, cellOf } from "./report-sheet.mjs";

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

test("a cell is plain text or { text, tone, sub }", () => {
  assert.deepEqual(cellOf("a"), { text: "a" });
  assert.deepEqual(cellOf({ text: "1", tone: "bad" }), { text: "1", tone: "bad" });
});

test("the printed report keeps page margins and page numbers", () => {
  const css = readFileSync(new URL("../design/ui-report.css", import.meta.url), "utf8");
  // side and top margins are part of the page content, so a print window set to "Margins: None" cannot remove them
  assert.match(css, /ui-report__frame > tbody > tr > td[^{]*\{ padding: 0 \d+mm;/);
  assert.match(css, /ui-report__margin-top \{ height: \d+mm; \}/);
  assert.match(css, /ui-report__margin-bottom \{ height: \d+mm; \}/);
  assert.match(css, /counter\(page\)/);
});

test("a drawing is scaled into the box with y turned down", async () => {
  const { drawingLayout } = await import("./report-sheet.mjs");
  const d = drawingLayout([{ points: [[0, 0], [100, 0], [100, 50], [0, 50]] }], { width: 212, pad: 6 });
  assert.equal(d.height, 112);
  assert.equal(d.shapes[0].points, "6,106 206,106 206,6 6,6");
  assert.deepEqual(d.shapes[0].at, [106, 20]);
  assert.equal(drawingLayout([]).height, 0);
});
