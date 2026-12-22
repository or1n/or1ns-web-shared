import { test } from "node:test";
import assert from "node:assert/strict";
import { nextChoice } from "./segmented.mjs";

test("arrow, Home and End keys move inside the choices", () => {
  const v = ["a", "b", "c"];
  assert.equal(nextChoice(v, "a", "ArrowRight"), "b"); assert.equal(nextChoice(v, "a", "ArrowLeft"), "a"); assert.equal(nextChoice(v, "c", "ArrowDown"), "c");
  assert.equal(nextChoice(v, "b", "Home"), "a"); assert.equal(nextChoice(v, "b", "End"), "c"); assert.equal(nextChoice(v, "b", "x"), null);
});
