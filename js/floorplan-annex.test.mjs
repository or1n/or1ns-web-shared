import { test } from "node:test";
import assert from "node:assert/strict";
import { annexParts, withAnnexes, annexArea } from "./floorplan-annex.mjs";

const attic = { id: "room-901", name: "Attic", x: 0, y: 0, width: 2000, depth: 3000, side: "south", doorWidth: 800 };

test("2 by 3 metres is 6 m2 with the door in the middle of a 2 m side", () => {
  const { room, door, walls } = annexParts(attic);
  assert.equal(annexArea(attic), 6);
  assert.equal(room.area, 6);
  assert.deepEqual(door.rect, [600, -100, 1400, 0]);
  assert.deepEqual([door.hinge, door.closed, door.open], [[600, 0], [1400, 0], [600, 800]]);
  assert.equal(door.id, "door-901");
  assert.equal(walls.length, 5);
});

test("the door follows the chosen side and never gets wider than its wall", () => {
  const east = annexParts({ ...attic, side: "east" }).door;
  assert.deepEqual(east.rect, [2000, 1100, 2100, 1900]);
  assert.deepEqual(east.open, [1200, 1100]);
  assert.equal(annexParts({ ...attic, width: 700 }).door.radius, 600);
});

test("the drawing is not changed, its bounds grow around the new room", () => {
  const home = { bounds: [0, 0, 5000, 3000], walls: [], rooms: [], doors: [], windows: [], fixtures: [] };
  const full = withAnnexes(home, [{ ...attic, x: 6000 }]);
  assert.deepEqual(full.bounds, [0, -100, 8100, 3100]);
  assert.equal(full.rooms.length, 1);
  assert.equal(home.rooms.length, 0);
  assert.equal(withAnnexes(home, []), home);
});
