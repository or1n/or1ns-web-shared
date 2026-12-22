import { test } from "node:test";
import assert from "node:assert/strict";
import { moveFocus } from "./anchor-grid.mjs";

test("arrows move inside the grid", () => {
  assert.equal(moveFocus("center", "ArrowRight"), "middle-right"); assert.equal(moveFocus("center", "ArrowUp"), "top-center");
  assert.equal(moveFocus("top-right", "ArrowRight"), "top-right"); assert.equal(moveFocus("top-left", "ArrowUp"), "top-left");
  assert.equal(moveFocus("center", "End"), "bottom-right"); assert.equal(moveFocus("center", "Home"), "top-left"); assert.equal(moveFocus("center", "x"), "center");
});
