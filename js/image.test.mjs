import { test } from "node:test";
import assert from "node:assert/strict";
import { fitSize } from "./image.mjs";

test("a picture is only ever made smaller, keeping its shape", () => {
  assert.deepEqual(fitSize(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitSize(300, 200, 1600), { width: 300, height: 200 });
});
