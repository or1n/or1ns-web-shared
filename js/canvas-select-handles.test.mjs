import test from "node:test";
import assert from "node:assert/strict";
import { initialState, step } from "./canvas-select.mjs";

const bounds = { w: 1920, h: 1080 }, start = { x: 800, y: 400, w: 200, h: 100 };
const EDGES = { n: ["y"], s: ["y2"], w: ["x"], e: ["x2"], nw: ["x", "y"], ne: ["x2", "y"], sw: ["x", "y2"], se: ["x2", "y2"] };
const edges = (b) => ({ x: b.x, y: b.y, x2: b.x + b.w, y2: b.y + b.h });
/** A drag of `px` screen pixels on a frame shown at `scale` (screen px per unit): the machine gets units, as toUnits gives them. */
function drag(handle, px, scale, anchor) {
  const ctx = { box: () => start, bounds, anchor: () => anchor, snap: 0, min: 8 };
  let s = initialState(); const fx = [];
  const go = (ev) => { const r = step(s, ev, ctx); s = r.state; fx.push(...r.effects); };
  const u = px / scale, dx = handle.includes("e") ? u : handle.includes("w") ? -u * 0 + u : 0, dy = handle.includes("s") ? u : handle.includes("n") ? u : 0;
  go({ type: "down", x: 900, y: 450, hit: { id: "a", handle } }); go({ type: "move", x: 900 + dx, y: 450 + dy }); go({ type: "up" });
  return { after: fx.find((f) => f.type === "commit").after.a, dx, dy };
}
for (const scale of [1, 2, 0.5, 2 / 3]) for (const anchor of ["top-left", "top-right", "center"]) for (const handle of Object.keys(EDGES)) {
  test(`handle ${handle} by 40 px at scale ${scale}, anchor ${anchor}: only its edges move, by exactly the pointer`, () => {
    const { after, dx, dy } = drag(handle, 40, scale, anchor), a = edges(start), b = edges(after);
    for (const k of Object.keys(a)) {
      const moved = EDGES[handle].includes(k), want = moved ? a[k] + (k[0] === "x" ? dx : dy) : a[k];
      assert.ok(Math.abs(b[k] - want) < 1e-6, `${k}: ${b[k]} want ${want}`);
    }
  });
}
