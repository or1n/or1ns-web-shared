import { test } from "node:test";
import assert from "node:assert/strict";
import { drawFxText, measureFxText } from "./canvas-text.mjs";

const fake = () => {
  const calls = [];
  const ctx = new Proxy({ calls }, { get: (t, p) => (p in t ? t[p] : p === "measureText" ? (s) => ({ width: s.length * 5 }) : p === "getTransform" ? () => ({ a: 2 }) : (...a) => calls.push([p, ...a])) });
  return ctx;
};

test("width follows tracking and squeeze", () => {
  assert.equal(measureFxText(fake(), "123", { size: 7 }), 15);
  assert.equal(measureFxText(fake(), "123", { size: 7, track: 1, squeeze: 0.5 }), 8.5);
});

test("outline, shadow and glow are each drawn only when asked for", () => {
  const plain = fake(); drawFxText(plain, "9", 0, 0, { size: 7, color: "#fff" });
  assert.equal(plain.calls.filter((c) => c[0] === "fillText").length, 1);
  assert.equal(plain.calls.filter((c) => c[0] === "strokeText").length, 0);
  const all = fake(); drawFxText(all, "9", 0, 0, { size: 7, color: "#fff", outline: "#000", shadow: true, glow: "#ff0" });
  assert.equal(all.calls.filter((c) => c[0] === "fillText").length, 4);
  assert.equal(all.calls.filter((c) => c[0] === "strokeText").length, 4);
});
