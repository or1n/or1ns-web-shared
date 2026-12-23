import { test } from "node:test";
import assert from "node:assert/strict";
import { isOwnColour } from "./swatch-field.mjs";

const S = /** @type {[string, string][]} */ ([["", "Own shade"], ["#FF0000", "Red"]]);
test("an own colour is a hex value that no swatch holds", () => {
  assert.equal(isOwnColour(S, "#00ff00"), true);
  assert.equal(isOwnColour(S, "#ff0000"), false);
  assert.equal(isOwnColour(S, ""), false);
  assert.equal(isOwnColour(S, "blue"), false);
});
