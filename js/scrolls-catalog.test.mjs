import test from "node:test";
import assert from "node:assert/strict";
import { statsFor, scrollSet, usable, gameScrollFacts } from "./scrolls-catalog.mjs";

test("stats per slot and a set of four tiers", () => {
  assert.deepEqual(statsFor("claw"), ["watk"]);
  const set = scrollSet({ slot: "claw", stat: "watk" });
  assert.equal(set.length, 4);
  assert.equal(usable(set).length, 0);   // no price or gain known
});
test("own values win and make a scroll usable", () => {
  const set = scrollSet({ slot: "claw", stat: "watk", custom: { "claw.watk.lesser": { price: 100, gain: 1 } } });
  assert.equal(usable(set).length, 1);
  assert.equal(set[0].status, "assumption");
});
test("game facts: percentages become shares, destroy only when it can fail", () => {
  const f = gameScrollFacts([{ name: "Claw Attack Scroll: Chaos", success: 10, destroy: 50, stats: {} }]);
  const e = Object.values(f)[0];
  assert.equal(e.success, 0.1); assert.equal(e.destroyOnFail, 0.5);
});
