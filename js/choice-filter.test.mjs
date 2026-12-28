import test from "node:test";
import assert from "node:assert/strict";
import { nextSort, picked, shown } from "./choice-filter.mjs";

test("a click adds a choice and a second click takes it away", () => {
  assert.deepEqual(picked([], "a"), ["a"]);
  assert.deepEqual(picked(["a"], "b"), ["a", "b"]);
  assert.deepEqual(picked(["a", "b"], "a"), ["b"]);
  assert.deepEqual(picked(["a"], "b", false), ["b"]);
  assert.deepEqual(picked(["b"], "b", false), []);
});

test("a long list folds but keeps the chosen ones", () => {
  const options = ["a", "b", "c", "d"].map((value) => ({ value, label: value }));
  assert.deepEqual(shown(options, ["d"], 2, false).map((o) => o.value), ["a", "b", "d"]);
  assert.equal(shown(options, [], 2, true).length, 4);
  assert.equal(shown(options, [], 0, false).length, 4);
});

test("clicking the sorted key turns it around", () => {
  const date = { value: "date", label: "Date", dir: "desc" }, title = { value: "title", label: "Title" };
  assert.deepEqual(nextSort({ by: "date", dir: "desc" }, date), { by: "date", dir: "asc" });
  assert.deepEqual(nextSort({ by: "date", dir: "asc" }, title), { by: "title", dir: "asc" });
  assert.deepEqual(nextSort({ by: "title", dir: "asc" }, date), { by: "date", dir: "desc" });
});
