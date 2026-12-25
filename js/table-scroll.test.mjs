import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleSpan } from "./table-scroll.mjs";

test("the rows that show are found without measuring every row", () => {
  let asked = 0;
  const box = (i) => { asked++; return { top: i * 10, bottom: i * 10 + 10 }; };
  assert.deepEqual(visibleSpan(1000, box, 205, 245), [20, 24]);
  assert.ok(asked < 30, "asked " + asked);
  assert.deepEqual(visibleSpan(0, box, 0, 100), [-1, -1]);
  assert.deepEqual(visibleSpan(3, box, 500, 600), [-1, -1]);
});
