import test from "node:test";
import assert from "node:assert/strict";
import { readSteps } from "./read-steps.mjs";

test("runs in parallel and reports n of N with a rising fraction", async () => {
  const seen = [];
  const out = await readSteps([{ label: "a", run: async () => 1 }, { label: "b", run: async () => 2 }], (f, l) => seen.push([f, l]));
  assert.deepEqual(out, [1, 2]);
  assert.equal(seen[0][1], "Reading a, b (1 of 2)");
  assert.ok(seen.every(([f], i) => i === 0 || f >= seen[i - 1][0]));
  assert.ok(seen.at(-1)[0] <= 0.9 + 1e-9);
});
test("an optional read that fails gives null, a required one fails the load", async () => {
  const out = await readSteps([{ label: "x", run: async () => { throw new Error("no"); }, optional: true }]);
  assert.deepEqual(out, [null]);
  await assert.rejects(readSteps([{ label: "y", run: async () => { throw new Error("boom"); } }]), /boom/);
});
