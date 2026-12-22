import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, step, resizeByHandle } from "./canvas-select.mjs";
import { createHistory } from "./undo-stack.mjs";
import { snapBox } from "./canvas-snap.mjs";

const boxes = { a: { x: 10, y: 10, w: 20, h: 10 }, b: { x: 60, y: 40, w: 20, h: 10 } };
const ctx = (extra = {}) => ({ box: (id) => boxes[id] || null, bounds: { w: 100, h: 100 }, ids: ["a", "b"], anchor: () => "top-left", ...extra });
const run = (evs, c = ctx(), s = initialState()) => { const fx = []; let sw = false; for (const e of evs) { const r = step(s, e, c); s = r.state; fx.push(...r.effects); if (e.type === "click") sw = r.swallow; } return { s, fx, sw }; };
const hitA = { id: "a" };

test("pointerdown selects at once", () => {
  const { s, fx } = run([{ type: "down", x: 15, y: 12, hit: hitA }]);
  assert.deepEqual(s.selected, ["a"]); assert.deepEqual(fx[0], { type: "select", ids: ["a"] });
});
test("drag, release, then click keeps selection and position (the deselect bug)", () => {
  const { s, fx, sw } = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 25, y: 22 }, { type: "move", x: 35, y: 32 }, { type: "up" }, { type: "click" }]);
  assert.deepEqual(s.selected, ["a"]); assert.equal(sw, true, "click swallowed");
  const c = fx.find((f) => f.type === "commit"); assert.deepEqual(c.after.a, { x: 30, y: 30, w: 20, h: 10 }); assert.deepEqual(c.before.a, boxes.a);
  assert.equal(fx.filter((f) => f.type === "select").length, 1, "no deselect");
});
test("below the threshold is a click, not a move", () => {
  const { fx, s } = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 16, y: 12 }, { type: "up" }]);
  assert.equal(fx.some((f) => f.type === "set" || f.type === "commit"), false); assert.deepEqual(s.selected, ["a"]);
});
test("click on empty canvas clears; drag from empty does not", () => {
  const sel = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "up" }]).s;
  assert.deepEqual(run([{ type: "down", x: 90, y: 90, hit: null }, { type: "up" }], ctx(), sel).s.selected, []);
  assert.deepEqual(run([{ type: "down", x: 90, y: 90, hit: null }, { type: "move", x: 70, y: 70 }, { type: "up" }], ctx(), sel).s.selected, ["a"]);
});
test("Escape during a drag restores; Escape idle clears", () => {
  const r = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 40, y: 40 }, { type: "key", key: "Escape" }]);
  assert.deepEqual(r.fx.find((f) => f.type === "cancel").boxes.a, boxes.a); assert.deepEqual(r.s.selected, ["a"]);
  assert.deepEqual(run([{ type: "key", key: "Escape" }], ctx(), r.s).s.selected, []);
});
test("drag clamps inside the bounds; snaps to centre and other items with guides", () => {
  const r = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 500, y: 500 }]);
  assert.deepEqual(r.fx.at(-1).boxes.a, { x: 80, y: 90, w: 20, h: 10 });
  const sn = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 53, y: 12 }], ctx({ snap: 2, ids: ["a"] }));
  assert.equal(sn.fx.at(-1).boxes.a.x, 50); assert.ok(sn.fx.at(-1).guides.some((g) => g.axis === "x" && g.pos === 50));
  const alt = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "move", x: 53, y: 12, alt: true }], ctx({ snap: 2, ids: ["a"] }));
  assert.equal(alt.fx.at(-1).boxes.a.x, 48);
});
test("resize: the dragged edge follows the pointer, the opposite edge stays", () => {
  const r = resizeByHandle({ x: 60, y: 10, w: 20, h: 10 }, "w", -10, 0, "top-right", { w: 100, h: 100 });
  assert.deepEqual(r, { x: 50, y: 10, w: 30, h: 10 });
  const c = resizeByHandle({ x: 40, y: 40, w: 20, h: 20 }, "e", 5, 0, "center", { w: 100, h: 100 });
  assert.deepEqual([c.x, c.w], [40, 25]);
  const run2 = run([{ type: "down", x: 30, y: 15, hit: { id: "a", handle: "e" } }, { type: "move", x: 40, y: 15 }, { type: "up" }]);
  assert.equal(run2.fx.find((f) => f.type === "commit").after.a.w, 30);
});
test("shift-click multi-selects and moves together; keyboard nudge and undo keys", () => {
  const r = run([{ type: "down", x: 15, y: 12, hit: hitA }, { type: "up" }, { type: "down", x: 65, y: 45, hit: { id: "b" }, shift: true }, { type: "move", x: 75, y: 45 }]);
  assert.deepEqual(r.s.selected, ["a", "b"]); const set = r.fx.at(-1).boxes; assert.equal(set.a.x, 20); assert.equal(set.b.x, 70);
  const n = run([{ type: "key", key: "ArrowRight", shift: true }], ctx(), { ...initialState(), selected: ["a"] });
  assert.equal(n.fx.find((f) => f.type === "commit").after.a.x, 20);
  assert.equal(run([{ type: "key", key: "z", ctrl: true }]).fx[0].type, "undo"); assert.equal(run([{ type: "key", key: "z", ctrl: true, shift: true }]).fx[0].type, "redo");
  assert.equal(run([{ type: "key", key: "Tab" }], ctx(), { ...initialState(), selected: ["a"] }).s.selected[0], "b");
});
test("undo stack: push, merge, undo, redo, limit", () => {
  const h = createHistory({ limit: 2 });
  h.push({ label: "n", before: 1, after: 2, merge: "k" }); h.push({ label: "n", before: 2, after: 3, merge: "k" });
  assert.equal(h.undo().before, 1); assert.equal(h.redo().after, 3); assert.equal(h.canRedo(), false);
  h.push({ label: "x", before: 3, after: 4 }); h.push({ label: "y", before: 4, after: 5 }); assert.equal(h.undo().label, "y"); assert.equal(h.undo().label, "x"); assert.equal(h.undo(), null);
});
test("snapBox with threshold 0 does nothing", () => { assert.deepEqual(snapBox({ x: 1, y: 1, w: 2, h: 2 }, [], { w: 10, h: 10 }, 0).guides, []); });
