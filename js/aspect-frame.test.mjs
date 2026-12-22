import { test } from "node:test";
import assert from "node:assert/strict";
import { fitAspect, scaleFactor, initialPlay, playStart, tick, setSlow } from "./aspect-frame.mjs";
import { isAdvancedOpen, toggleAdvanced } from "./section-card.mjs";
import { isDefault, resetValue } from "./field-row.mjs";
import { copyStyle, pasteStyle } from "./style-clipboard.mjs";

test("fitAspect never squeezes: width/height always equals the aspect", () => {
  for (const [w, h] of [[800, 600], [400, 900], [3000, 500]]) { const f = fitAspect(w, h, 16 / 9); assert.ok(Math.abs(f.w / f.h - 16 / 9) < 1e-9); assert.ok(f.w <= w + 1e-9 && f.h <= h + 1e-9); }
  assert.ok(Math.abs(fitAspect(100, 100, 0).w / fitAspect(100, 100, 0).h - 16 / 9) < 1e-9);
  assert.equal(scaleFactor(960, 1920), 0.5); assert.equal(scaleFactor(10, 0), 1);
});
const d = { start: 1, main: 2, finish: 1 };
test("play start ends idle; slow is quarter speed; loop cycles; reduced motion plays nothing", () => {
  let p = playStart(initialPlay(), "start"), r = tick(p, 0.5, d); assert.equal(r.phase, "start"); r = tick(r.play, 0.6, d); assert.equal(r.play.mode, "idle");
  p = setSlow(playStart(initialPlay(), "start"), true); assert.equal(tick(p, 1, d).play.t, 0.25);
  p = playStart(initialPlay(), "loop"); assert.equal(tick(p, 1.5, d).phase, "main"); assert.equal(tick(p, 3.5, d).phase, "finish"); assert.equal(tick(p, 4.5, d).phase, "start");
  assert.equal(playStart({ ...initialPlay(), reduced: true }, "loop").mode, "idle");
  p = playStart(initialPlay(), "finish"); assert.equal(tick(p, 0.5, d).phase, "finish");
});
test("section state is remembered per key in a store", () => {
  const m = new Map(), store = { get: (k) => m.get(k), set: (k, v) => m.set(k, v) };
  assert.equal(isAdvancedOpen(store, "look"), false); assert.equal(toggleAdvanced(store, "look"), true); assert.equal(isAdvancedOpen(store, "look"), true); assert.equal(isAdvancedOpen(store, "when"), false);
});
test("field row reset and style clipboard", () => {
  assert.equal(isDefault(5, 5), true); assert.equal(isDefault(6, 5), false); assert.equal(isDefault(6, undefined), true); assert.equal(resetValue(5, 9), 5);
  const groups = { text: ["font", "size"], fx: ["glow"] }, clip = copyStyle({ font: "A", size: 3, glow: { r: 2 }, other: 1 }, groups, ["text"]);
  assert.deepEqual(clip, { font: "A", size: 3 }); const t = { font: "B", size: 1, glow: 0, other: 2 };
  assert.deepEqual(pasteStyle(t, clip), { font: "A", size: 3, glow: 0, other: 2 }); assert.equal(t.font, "B");
});
