import { test } from "node:test";
import assert from "node:assert/strict";
import { createSlowWatch } from "./slow-watch.mjs";

test("it speaks once, only after enough slow runs in a row", () => {
  const said = [], w = createSlowWatch({ limitMs: 100, times: 3, onSlow: (ms) => said.push(ms) });
  [200, 200, 50, 200, 200].forEach((ms) => w.note(ms));
  assert.deepEqual(said, []);
  [201.4, 300].forEach((ms) => w.note(ms));
  assert.deepEqual(said, [201]);
  w.reset(); [200, 200, 200].forEach((ms) => w.note(ms));
  assert.equal(said.length, 2);
});
