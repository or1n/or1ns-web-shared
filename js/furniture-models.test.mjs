import { test } from "node:test";
import assert from "node:assert/strict";
import { KINDS3D, MATERIALS, MAX_PARTS, partsOf } from "./furniture-models.mjs";

const WANTED = `box base-cabinet wall-cabinet counter sink tap pipes boiler wall-tiles rail wall-bin hob shelf-board dishwasher
hood duct fridge open-rack washer dryer basin vanity toilet radiator shower desk monitor pc-tower chair office-chair low-cabinet
turntable speaker tv wall-shelf sofa side-table round-table bookcase shoe-rack coat-rack wardrobe mirror-wardrobe bed nightstand
crate door-stop`.split(/\s+/);

const inside = (parts, [w, d, h], note) => {
  const e = 1e-6;
  for (const p of parts) {
    assert.ok(p.w > 0 && p.d > 0 && p.h > 0, `${note}: empty part`);
    assert.ok(p.x >= -w / 2 - e && p.x + p.w <= w / 2 + e && p.y >= -d / 2 - e && p.y + p.d <= d / 2 + e && p.z >= -e && p.z + p.h <= h + e, `${note}: outside`);
    assert.ok(p.shape === "box" || p.shape === "cyl", note);
    assert.ok(MATERIALS[p.material], `${note}: material ${p.material}`);
  }
};
// Parts that cross each other would be painted in the wrong order.
const overlaps = (parts) => {
  const out = [], cross = (a, al, b, bl) => Math.min(a + al, b + bl) - Math.max(a, b) > 0.5;
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b, j) => {
    if (cross(a.x, a.w, b.x, b.w) && cross(a.y, a.d, b.y, b.d) && cross(a.z, a.h, b.z, b.h)) out.push([i, i + 1 + j]);
  }));
  return out;
};

test("every wanted kind exists with labels, size, material and height", () => {
  assert.deepEqual(Object.keys(KINDS3D).sort(), [...WANTED].sort());
  for (const [id, k] of Object.entries(KINDS3D)) {
    assert.ok(k.label.en && k.label.nl && MATERIALS[k.material] && k.z >= 0, id);
    assert.ok(k.size.length === 3 && k.size.every((v) => v > 0), id);
  }
});

test("parts stay inside the piece, within the limit, at several sizes", () => {
  for (const [kind, k] of Object.entries(KINDS3D)) {
    for (const s of [0.1, 0.75, 1, 1.5, 4]) {
      const size = k.size.map((v) => v * s);
      const parts = partsOf({ kind, width: size[0], depth: size[1], height: size[2] });
      assert.ok(parts.length >= (kind === "box" ? 1 : 2) || s < 0.5, `${kind} x${s}: ${parts.length}`);
      assert.ok(parts.length >= 1 && parts.length <= MAX_PARTS, `${kind} x${s}: ${parts.length}`);
      inside(parts, size, `${kind} x${s}`);
    }
  }
});

test("parts do not cross each other at usual sizes", () => {
  for (const [kind, k] of Object.entries(KINDS3D)) {
    for (const s of [0.85, 1, 1.25]) {
      const [width, depth, height] = k.size.map((v) => v * s);
      assert.deepEqual(overlaps(partsOf({ kind, width, depth, height })), [], `${kind} x${s}`);
    }
  }
});

test("the material of the piece colours it, unknown ones fall back", () => {
  assert.ok(partsOf({ kind: "sofa", material: "green" }).some((p) => p.material === "green"));
  assert.ok(!partsOf({ kind: "sofa", material: "green" }).some((p) => p.material === "brown"));
  assert.ok(partsOf({ kind: "sofa", material: "nope" }).some((p) => p.material === "brown"));
});

test("an unknown kind or a bad size still gives a shape", () => {
  assert.deepEqual(partsOf({ kind: "constructor", width: 100, depth: 200, height: 300, material: "oak" }),
    [{ x: -50, y: -100, z: 0, w: 100, d: 200, h: 300, shape: "box", material: "oak" }]);
  inside(partsOf({ kind: "desk", width: -5, depth: NaN }), KINDS3D.desk.size, "desk defaults");
});

test("cabinets have handles in front of their doors, the boiler has two dials and a red lamp", () => {
  const cab = partsOf({ kind: "base-cabinet" }), front = -KINDS3D["base-cabinet"].size[1] / 2;
  assert.equal(cab.filter((p) => p.material === "black" && p.y === front).length, 2);
  const boiler = partsOf({ kind: "boiler" });
  assert.equal(boiler.filter((p) => p.material === "grey" && p.shape === "cyl" && p.h < 100 && p.w < 100).length, 2);
  assert.equal(boiler.filter((p) => p.material === "red").length, 1);
});
