import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, step, resizeWithModifiers } from "./canvas-select.mjs";
const boxes = { a: { x: 100, y: 100, w: 100, h: 50 }, b: { x: 300, y: 100, w: 50, h: 50 } };
const ctx = (extra = {}) => ({ box: (id) => boxes[id] ?? null, bounds: { w: 800, h: 450 }, ids: ["a", "b"], anchor: () => "top-left", ...extra });
const run = (evs, c = ctx()) => { let s = initialState(), out = []; for (const e of evs) { const r = step(s, e, c); s = r.state; out.push(...r.effects); } return { s, out }; };
test("Shift locks a move to one axis", () => {
  const { out } = run([{ type: "down", x: 150, y: 120, hit: { id: "a" } }, { type: "move", x: 190, y: 130, shift: true }]);
  const set = out.find((e) => e.type === "set"); assert.equal(set.boxes.a.x, 140); assert.equal(set.boxes.a.y, 100);
});
test("Shift on a corner keeps the shape; Alt resizes from the centre", () => {
  const r = resizeWithModifiers(boxes.a, "se", 40, 0, "top-left", { w: 800, h: 450 }, 0, { shift: true }); assert.ok(Math.abs(r.w / r.h - 2) < 0.01);
  const c = resizeWithModifiers(boxes.a, "e", 20, 0, "top-left", { w: 800, h: 450 }, 0, { alt: true }); assert.equal(c.w, 140); assert.equal(c.x, 80);
});
test("an empty drag is a marquee and selects what it touches; shift adds", () => {
  let { s, out } = run([{ type: "down", x: 10, y: 10, hit: null }, { type: "move", x: 220, y: 200 }, { type: "up" }]);
  assert.ok(out.some((e) => e.type === "marquee" && e.rect)); assert.deepEqual(s.selected, ["a"]); assert.ok(out.some((e) => e.type === "marquee" && e.rect === null));
  const all = run([{ type: "down", x: 10, y: 10, hit: null }, { type: "move", x: 400, y: 200, shift: true }, { type: "up" }]); assert.deepEqual(all.s.selected, ["a", "b"]);
});
test("Ctrl+Alt+arrows resize the selection; plain arrows still nudge", () => {
  let st = run([{ type: "down", x: 150, y: 120, hit: { id: "a" } }, { type: "up" }]).s;
  const r = step(st, { type: "key", key: "ArrowRight", ctrl: true, alt: true, shift: true }, ctx()); assert.equal(r.effects.find((e) => e.type === "set").boxes.a.w, 110);
  const n = step(st, { type: "key", key: "ArrowRight" }, ctx()); assert.equal(n.effects.find((e) => e.type === "set").boxes.a.x, 101);
});
