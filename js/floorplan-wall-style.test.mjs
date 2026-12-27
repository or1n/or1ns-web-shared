import { test } from "node:test";
import assert from "node:assert/strict";
import { wallStyle, shownHeights, wallVars, cutaway } from "./floorplan-wall-style.mjs";

test("old saved views still work and bad values fall back", () => {
  assert.equal(wallStyle({ walls: "full" }).walls, "solid");
  assert.deepEqual([wallStyle({ walls: "half" }).walls, wallStyle({ walls: "half" }).wallHeight], ["solid", 1000]);
  const s = wallStyle({ walls: "glass", wallHeight: 1, wallOpacity: 400, wallEdge: "red", wallDash: "wavy", wallLine: 99 });
  assert.deepEqual(s, { walls: "glass", wallHeight: 50, wallOpacity: 100, wallEdge: "", wallDash: "solid", wallLine: 6 });
});

test("a low wall lowers doors and sills in 3D only", () => {
  const h = { wall: 2600, door: 2300, sill: 900, head: 2300 };
  assert.deepEqual(shownHeights(h, { mode: "3d", wallHeight: 100 }), { wall: 100, door: 100, head: 100, sill: 100 });
  assert.equal(shownHeights(h, { mode: "2d", wallHeight: 100 }), h);
  assert.equal(wallVars(wallStyle({ wallDash: "dashed", wallEdge: "#112233" })), "--fp-wall-opacity:0.2;--fp-wall-dash:6 4;--fp-wall-line:1;--fp-wall-edge:#112233");
});

test("cutaway lowers only the walls on the viewer's side", () => {
  const wall = (y, z0 = 0) => ({ poly: [[0, y], [10, y], [10, y + 1]], z0, z1: 2600, kind: "wall", id: `w${y}-${z0}` });
  const out = cutaway([wall(-50), wall(50), wall(50, 2300), { ...wall(50), kind: "furniture" }], [0, 1], [5, 0]);
  assert.deepEqual(out.map((s) => s.z1), [2600, 100, 2600]);
});
