import { test } from "node:test";
import assert from "node:assert/strict";
import { menuPosition } from "./row-menu.mjs";

const view = { width: 800, height: 600 }, menu = { width: 200, height: 40 };
test("the menu opens under its button, flips up at the bottom and stays in the window", () => {
  assert.deepEqual(menuPosition({ top: 100, bottom: 124, right: 500 }, menu, view), { top: 126, left: 300 });
  assert.deepEqual(menuPosition({ top: 570, bottom: 594, right: 500 }, menu, view), { top: 528, left: 300 });
  assert.equal(menuPosition({ top: 0, bottom: 24, right: 100 }, menu, view).left, 0);
});
