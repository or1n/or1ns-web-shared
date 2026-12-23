import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_REGIONS, drawSample, nextStep } from "./preview-sample.mjs";

test("the sample picture draws every region inside the canvas", () => {
  const rects = [], words = [];
  drawSample(/** @type {any} */ ({ fillRect: (...a) => rects.push(a), fillText: (t) => words.push(t) }), 800, 450);
  assert.equal(rects.length, SAMPLE_REGIONS.length + 1);
  for (const [x, y, w, h] of rects) assert.ok(x >= 0 && y >= 0 && x + w <= 800.5 && y + h <= 450.5);
  assert.ok(words.includes("Minimap")); assert.ok(!words.includes("Character"));
  assert.deepEqual(words.slice(-2), ["Sample picture:", "share the game to see yours"]);
});

test("the next step is the first one not done", () => {
  assert.equal(nextStep([{ done: true }, { done: false }, { done: false }]), 1);
  assert.equal(nextStep([{ done: true }]), -1);
});
