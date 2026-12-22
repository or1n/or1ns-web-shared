import { test } from "node:test";
import assert from "node:assert/strict";
import { previewFps, previewLine } from "./preview-rate.mjs";
test("auto follows the headroom, drops to 1 when busy, 0 when hidden", () => {
  assert.equal(previewFps({ readMs: 2, readFps: 10 }).fps, 12); assert.equal(previewFps({ readMs: 15, readFps: 10 }).fps, 8); assert.equal(previewFps({ readMs: 40, readFps: 10 }).fps, 4);
  assert.equal(previewFps({ readMs: 80, readFps: 10 }).fps, 1); assert.equal(previewFps({ shed: 1, readMs: 1 }).fps, 1); assert.equal(previewFps({ pressure: "serious" }).fps, 1);
  assert.equal(previewFps({ hidden: true }).fps, 0); assert.equal(previewFps({ saver: true, readMs: 1 }).fps, 2);
});
test("low and smooth are the user's choice; smooth is held back under pressure", () => {
  assert.equal(previewFps({ mode: "low", readMs: 1 }).fps, 1); assert.equal(previewFps({ mode: "smooth" }).fps, 15); assert.equal(previewFps({ mode: "smooth", shed: 2 }).fps, 5);
  assert.match(previewLine(previewFps({ readMs: 2 })), /Preview 12\/s \(headroom ok\)/);
});
