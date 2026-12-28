import test from "node:test";
import assert from "node:assert/strict";
import { evalExpr, readPart, readAssembly } from "./partdown.mjs";

const PART = `partdown 3
part "Leg" {
  material "Spruce" (density: 450 kg/m3)
  color "#d9b57f"
  made by saw then drill
  param x = 0 mm in -100..2000 mm "Left face"
  let half = 44 mm / 2
  sketch plan on xy(10 mm) { outline = rect(44 mm, 20 mm, center: [x + half, 10 mm]) }
  body = extrude(plan, 700 mm)
  sketch side on xz { hole = circle(d: 4 mm, center: [1 mm, 1 mm]) }
  drill = cut(side)
}`;

test("expressions with units and names, without eval", () => {
  assert.equal(evalExpr("x + 44 mm / 2", { x: 18 }), 40);
  assert.equal(evalExpr("-(2 mm - 5 mm) * 3"), 9);
  assert.throws(() => evalExpr("process.exit"), /unknown value/);
});

test("an extruded outline becomes a prism; what is not understood is listed", () => {
  const p = readPart(PART, { x: 100 });
  assert.deepEqual([p.name, p.material, p.color, p.made], ["Leg", "Spruce", "#d9b57f", "saw"]);
  assert.deepEqual(p.solids, [{ prism: { points: [[100, 0], [144, 0], [144, 20], [100, 20]], z0: 10, z1: 710 } }]);
  assert.deepEqual(p.skipped, ["cut side"]);
});

test("an assembly lists what it places and with which values", () => {
  assert.deepEqual(readAssembly(`  use a1 = part("leg.part", x: 18 mm)\n  use a2 = part("leg.part")\n`).uses, [{ id: "a1", file: "leg.part", args: { x: 18 } }, { id: "a2", file: "leg.part", args: {} }]);
});
