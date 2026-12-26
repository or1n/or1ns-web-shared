import { test } from "node:test";
import assert from "node:assert/strict";
import { CASH_LAYOUT, capacity, clashes, partOf } from "./cash-slots.mjs";

test("a game id gives its cash slot", () => {
  assert.deepEqual([1007100, "01057121", 1117000, 1702175, 5000001, 1802000, 2000000].map(partOf), ["hat", "overall", "ring", "weapon", "pet", "petequip", "other"]);
});

test("an overall takes top and bottom; two rings fit", () => {
  assert.deepEqual(clashes("overall"), ["overall", "top", "bottom"]);
  assert.deepEqual(clashes("top"), ["top", "overall"]);
  assert.equal(capacity("ring"), 2);
  assert.equal(capacity("pet"), null);
});

test("no two slots of the layout share a cell", () => {
  const cells = Object.values(CASH_LAYOUT).map((c) => `${c.col},${c.row}`);
  assert.equal(new Set(cells).size, cells.length);
});
