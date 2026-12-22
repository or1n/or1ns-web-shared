import { test } from "node:test";
import assert from "node:assert/strict";
import { anchorFraction, anchorName, anchorPoint, resizeFromAnchor, moveAnchor, moveToPoint, toPercent, fromPercent, clampBox, offsetFromAnchor, boxFromOffset } from "./anchor-box.mjs";

const B = { w: 1, h: 1 }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const TR = { x: 0.8, y: 0, w: 0.2, h: 0.14 };
test("fractions and names", () => {
  assert.deepEqual(anchorFraction("top-right"), [1, 0]); assert.deepEqual(anchorFraction("center"), [0.5, 0.5]); assert.deepEqual(anchorFraction("bottom-left"), [0, 1]);
  assert.deepEqual(anchorFraction("nope"), [0, 0]); assert.equal(anchorName("tr"), "top-right"); assert.equal(anchorName("zz"), "top-left");
});
test("top-right: narrower keeps the right edge", () => {
  const r = resizeFromAnchor(TR, "top-right", 0.1, 0.14, B);
  near(r.x + r.w, 1); near(r.w, 0.1); near(r.x, 0.9); near(r.y, 0);
});
test("top-right: wider grows to the left, clamped at the screen edge", () => {
  const r = resizeFromAnchor(TR, "top-right", 0.4, 0.14, B);
  near(r.x, 0.6); near(r.x + r.w, 1);
  const c = resizeFromAnchor(TR, "top-right", 5, 5, B);
  near(c.x, 0); near(c.w, 1); near(c.h, 1 - 0);
});
test("top-left grows right; bottom-right grows up and left; centre grows both ways", () => {
  const a = resizeFromAnchor({ x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, "top-left", 0.4, 0.3, B); near(a.x, 0.1); near(a.y, 0.1);
  const b = resizeFromAnchor({ x: 0.7, y: 0.7, w: 0.2, h: 0.2 }, "bottom-right", 0.4, 0.4, B); near(b.x + b.w, 0.9); near(b.y + b.h, 0.9);
  const c = resizeFromAnchor({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, "center", 0.4, 0.2, B); near(c.x, 0.3); near(c.w, 0.4); near(c.y, 0.4);
});
test("centre growth is limited by the nearer screen edge", () => {
  const c = resizeFromAnchor({ x: 0.7, y: 0.4, w: 0.2, h: 0.2 }, "center", 0.9, 0.2, B); // centre x = .8: room 0.2 to the right -> max w .4
  near(c.w, 0.4); near(c.x + c.w / 2, 0.8);
});
test("minimum size", () => {
  const r = resizeFromAnchor(TR, "top-right", 0, 0, B, 0.02); near(r.w, 0.02); near(r.x + r.w, 1);
});
test("moveAnchor changes only the reference point, never the box", () => {
  const m = moveAnchor(TR, "tr"); assert.deepEqual(m.box, TR); assert.equal(m.anchor, "top-right"); near(m.point.x, 1);
  const m2 = moveAnchor(TR, "center"); assert.deepEqual(m2.box, TR); near(m2.point.x, 0.9); near(m2.point.y, 0.07);
});
test("moveToPoint clamps", () => {
  const r = moveToPoint(TR, "top-right", 2, -1, B); near(r.x, 0.8); near(r.y, 0);
  const c = moveToPoint({ x: 0, y: 0, w: 0.2, h: 0.2 }, "center", 0.5, 0.5, B); near(c.x, 0.4); near(c.y, 0.4);
});
test("percent round trip and clampBox", () => {
  const p = toPercent(TR, B); near(p.x, 80); assert.deepEqual(fromPercent(p, B).w.toFixed(6), "0.200000");
  const c = clampBox({ x: 0.95, y: -1, w: 0.2, h: 2 }, B); near(c.x, 0.8); near(c.y, 0); near(c.h, 1);
});
test("offset model round trip", () => {
  for (const a of ["top-left", "top-right", "center", "bottom-center"]) {
    const S = { w: 1920, h: 1080 }, box = { x: 300, y: 200, w: 250, h: 100 }, o = offsetFromAnchor(box, a, S), back = boxFromOffset(a, o.dx, o.dy, box.w, box.h, S);
    near(back.x, box.x); near(back.y, box.y);
  }
  const o = offsetFromAnchor(TR, "top-right", B); near(o.dx, 0); near(o.dy, 0);
});
