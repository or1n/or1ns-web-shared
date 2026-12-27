// Furniture pieces on a floor plan: solids, rotation, elevation and the helpers, on made-up pieces.
import { test } from "node:test";
import assert from "node:assert/strict";
import { solidsOfPiece, withDefaults, turned, nudge, copyName, isMounted, materialLabel, kindIds, kindDefaults, pieceColor } from "./floorplan-furniture.mjs";
import { MATERIALS, KINDS3D, partsOf } from "./furniture-models.mjs";
import { solidsOf, paintOrder, projector } from "./floorplan-3d.mjs";

const piece = { id: "a", name: "Test", x: 1000, y: 2000, width: 600, depth: 400, height: 800, rotation: 0 };
const extent = (solids, i) => { const v = solids.flatMap((s) => s.poly.map((p) => p[i])); return [Math.min(...v), Math.max(...v)].map(Math.round); };

test("an old piece is a white box on the floor", () => {
  assert.deepEqual([withDefaults(piece).kind, withDefaults(piece).material, withDefaults(piece).z], ["box", "white", 0]);
  assert.equal(withDefaults({ ...piece, kind: "nope", material: "nope" }).kind, "box");
  const [s, ...rest] = solidsOfPiece(piece);
  assert.equal(rest.length, 0);
  assert.deepEqual([s.z0, s.z1, s.color], [0, 800, MATERIALS.white]);
  assert.deepEqual([extent([s], 0), extent([s], 1)], [[700, 1300], [1800, 2200]]);
});

test("rotation and elevation move the solids", () => {
  const solids = solidsOfPiece({ ...piece, rotation: 90, z: 1400 });
  assert.deepEqual([extent(solids, 0), extent(solids, 1), solids[0].z0, solids[0].z1], [[800, 1200], [1700, 2300], 1400, 2200]);
  assert.equal(isMounted({ z: 1400 }), true);
  assert.equal(isMounted({}), false);
});

test("every kind gives solids inside its box; cylinders have 12 sides", () => {
  let cylinders = 0;
  for (const kind of kindIds()) {
    const d = kindDefaults(kind), p = { ...piece, ...d, kind, x: 0, y: 0 };
    const solids = solidsOfPiece(p), parts = partsOf(p);
    assert.equal(solids.length, parts.length, kind);
    assert.ok(solids.every((s) => s.z0 >= d.z - 1 && s.z1 <= d.z + d.height + 1 && s.color), kind);
    cylinders += parts.filter((part, i) => part.shape === "cyl" && solids[i].poly.length === 12).length;
    assert.ok(KINDS3D[kind].label.nl, kind);
  }
  assert.ok(cylinders > 0);
});

test("stacked parts are painted bottom first, and a big home still orders", () => {
  const low = { ...piece, id: "low" }, high = { ...piece, id: "high", z: 800 };
  const view = projector({ yaw: -30, pitch: 50 });
  assert.deepEqual(paintOrder(solidsOf({ walls: [], doors: [], windows: [] }, {}, [high, low]), view).map((s) => s.id), ["low", "high"]);
  const many = Array.from({ length: 400 }, (_, i) => ({ ...piece, id: `p${i}`, x: (i % 20) * 700, y: Math.floor(i / 20) * 500 }));
  const solids = solidsOf({ walls: [], doors: [], windows: [] }, {}, many);
  assert.equal(new Set(paintOrder(solids, view)).size, 400);
});

test("turning, nudging, copy names, colours and labels", () => {
  assert.deepEqual([turned(170, 15), turned(-90, -90), turned(0, -15)], [-175, 180, -15]);
  assert.deepEqual(nudge({ x: 5, y: 5 }, "ArrowUp"), { x: 5, y: 15 });
  assert.deepEqual(nudge({ x: 5, y: 5 }, "ArrowLeft", true), { x: -95, y: 5 });
  assert.equal(nudge({ x: 0, y: 0 }, "a"), null);
  assert.equal(copyName("Shelf", ["Shelf"]), "Shelf 2");
  assert.equal(copyName("Shelf 2", ["Shelf", "Shelf 2"]), "Shelf 3");
  assert.equal(pieceColor({ material: "oak" }), MATERIALS.oak);
  assert.equal(materialLabel("fabric-grey", "nl"), "grijze stof");
  assert.equal(materialLabel("light-wood"), "light wood");
});
