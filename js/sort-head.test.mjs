import test from "node:test";
import assert from "node:assert/strict";
import { sortRows, nextSort } from "./sort-head.mjs";

test("sorts numbers and text, empty last, and flips", () => {
  const rows = [{ a: 10, b: "b" }, { a: 2, b: "" }, { a: 3, b: "a" }];
  assert.deepEqual(sortRows(rows, { key: "a", dir: 1 }).map((r) => r.a), [2, 3, 10]);
  assert.deepEqual(sortRows(rows, { key: "b", dir: -1 }).map((r) => r.b), ["b", "a", ""]);
  assert.deepEqual(nextSort({ key: "a", dir: 1 }, "a"), { key: "a", dir: -1 });
  assert.deepEqual(nextSort({ key: "a", dir: 1 }, "b", -1), { key: "b", dir: -1 });
});
