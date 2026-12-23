import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlayGate } from "./play-gate.mjs";

test("stopped until started, remembered, and listeners are told", () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const gate = createPlayGate("k", storage), seen = [];
  gate.subscribe((v) => seen.push(v));
  assert.equal(gate.on(), false);
  gate.toggle(); gate.set(true);
  assert.deepEqual(seen, [false, true]);
  assert.equal(createPlayGate("k", storage).on(), true);
});
