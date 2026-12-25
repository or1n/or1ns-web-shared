import test from "node:test";
import assert from "node:assert/strict";
import { formulaCard, leaves, setLeaf, showResult } from "./formula-card.mjs";

test("inputs are flattened and written back without new keys", () => {
  const v = { a: { left: 1 }, hits: [1, 2], on: true };
  assert.deepEqual(leaves(v), [["a.left", 1], ["hits.0", 1], ["hits.1", 2], ["on", true]]);
  assert.deepEqual(setLeaf(v, "hits.1", 9).hits, [1, 9]);
  assert.deepEqual(setLeaf(v, "a.left", 5).a, { left: 5 });
  assert.deepEqual(setLeaf(v, "__proto__.x", 1), v);
  assert.equal(v.hits[1], 2, "the original is untouched");
});
test("results are words", () => {
  assert.equal(showResult(0.466847814), "0.4668");
  assert.equal(showResult({ min: 1, max: 2 }), "min 1 · max 2");
  assert.equal(showResult(false), "no");
  assert.equal(showResult(null), "cannot be computed");
});
test("a card is drawn from the formula's own fields", () => {
  const formula = { id: "x", status: "partial", confirmedInGame: false, expression: ["a + 1"], variables: { a: "one" }, constants: {}, conditions: [], contributors: ["@a"], example: { input: { a: 1 }, output: 2 } };
  assert.ok(formulaCard({ formula, values: { a: 1 }, result: 2 }).strings.join("").includes("Worked example"));
});
