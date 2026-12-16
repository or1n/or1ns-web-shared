import { test } from "node:test";
import assert from "node:assert/strict";
import { groupMaps } from "./map-mob-picker.mjs";

test("maps are grouped by region and street, empty and event maps left out", () => {
  const g = groupMaps([
    { id: 1, name: "B Field", street: "Henesys", region: "Victoria", mobs: 3 }, { id: 2, name: "A Field", street: "Henesys", region: "Victoria", mobs: 2 }, { id: 3, name: "Cave", street: "Perion", region: "Victoria", mobs: 4 },
    { id: 4, name: "Town", street: "Henesys", region: "Victoria", mobs: 0 }, { id: 5, name: "Event map", street: "x", region: "Event", mobs: 9 }, { id: 6, name: "Orbis Tower", street: "Orbis", region: "Ossyria", mobs: 1 },
  ]);
  assert.deepEqual(g.map((r) => [r.name, r.count]), [["Victoria", 3], ["Ossyria", 1]]);
  assert.deepEqual([...g[0].streets.get("Henesys").maps.map((m) => m.name)], ["A Field", "B Field"], "sorted by name inside a street");
  assert.equal(g[0].streets.size, 2);
});
