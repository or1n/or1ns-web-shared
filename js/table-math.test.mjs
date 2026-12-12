import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRows, pickLists, sortText } from "./table-math.mjs";

const cols = [{ key: "name", label: "Name" }, { key: "price", label: "Price", num: true }, { key: "town", label: "Town" }];

test("sorts numbers as numbers, text naturally, empty last", () => {
  const rows = [{ name: "b10", price: 5 }, { name: "b2", price: null }, { name: "a", price: 30 }];
  assert.deepEqual(sortRows(cols, rows, { key: "price", dir: 1 }).map((r) => r.price), [5, 30, null]);
  assert.deepEqual(sortRows(cols, rows, { key: "price", dir: -1 }).map((r) => r.price), [30, 5, null]);
  assert.deepEqual(sortRows(cols, rows, { key: "name", dir: 1 }).map((r) => r.name), ["a", "b2", "b10"]);
  assert.equal(sortRows(cols, rows, null), rows);
});

test("pick lists only for repeating text columns with 8+ rows", () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({ name: `n${i}`, price: i, town: i % 2 ? "Henesys" : "Ellinia" }));
  assert.deepEqual(pickLists(cols, rows), [{ index: 2, label: "Town", values: ["Ellinia", "Henesys"] }]);
  assert.deepEqual(pickLists(cols, rows.slice(0, 5)), []);
});

test("sortText leaves objects and empties blank", () => {
  assert.equal(sortText({ key: "x" }, { x: { a: 1 } }), "");
  assert.equal(sortText({ key: "x", value: (r) => r.y * 2 }, { y: 4 }), "8");
});
