import { test } from "node:test";
import assert from "node:assert/strict";
import { polysOverlap, swingPolygon, fitsThrough, checkPiece, isLegal } from "./floorplan-checks.mjs";
import { between, coastStep, createGlide } from "./floorplan-glide.mjs";

const square = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
const door = { id: "d", hinge: [0, 0], closed: [900, 0], open: [0, 900], radius: 900, rect: null, between: ["r", null], state: "open" };
const plan = { walls: [square(-500, -500, 400)], doors: [door] };
const piece = (o) => ({ id: "a", x: 3000, y: 3000, width: 600, depth: 600, height: 800, rotation: 0, kind: "box", room: "r", ...o });

test("overlap needs more than the slack", () => {
  assert.equal(polysOverlap(square(0, 0, 100), square(90, 0, 100)), false);
  assert.equal(polysOverlap(square(0, 0, 100), square(50, 50, 100)), true);
});
test("a swing runs from closed to open", () => {
  const p = swingPolygon(door, 2);
  assert.deepEqual(p.slice(1).map((q) => q.map(Math.round)), [[900, 0], [636, 636], [0, 900]]);
});
test("a piece is checked against pieces, walls and doors", () => {
  assert.equal(isLegal(checkPiece(piece({}), { plan })), true);
  assert.equal(checkPiece(piece({ x: 400, y: 400 }), { plan }).doors.length, 1);
  assert.equal(checkPiece(piece({ x: -300, y: -300 }), { plan }).wall, true);
  const other = piece({ id: "b", x: 3100 });
  assert.equal(checkPiece(piece({}), { plan, pieces: [other] }).pieces.length, 1);
  assert.equal(checkPiece(piece({}), { plan, pieces: [{ ...other, z: 1000 }] }).pieces.length, 0);
});
test("fitting through a door allows tipping", () => {
  assert.equal(fitsThrough({ width: 2000, depth: 800, height: 900 }, 900, 2300), true);
  assert.equal(checkPiece(piece({ width: 1200, depth: 1200, height: 1200 }), { plan }).fits, false);
});
test("a glide takes the short way and a coast stops", () => {
  const cam = { mode: "3d", yaw: 170, pitch: 0, zoom: 1, panX: 0, panY: 0 };
  assert.ok(between(cam, { ...cam, yaw: -170 }, 0.5).yaw > 170);
  assert.equal(between(cam, { ...cam, yaw: -170 }, 1).yaw, -170);
  let speed = { yaw: 5, pitch: 0 }, frames = 0;
  while (speed && frames < 200) { speed = coastStep(speed); frames++; }
  assert.ok(frames < 40);
  let last;
  createGlide({ get: () => cam, set: (c) => (last = c), reduced: () => true }).to({ ...cam, yaw: 10 });
  assert.equal(last.yaw, 10);
});
test("the view cube shows the sides that face the camera", async () => {
  const { cubeFaces, CUBE_VIEWS } = await import("./floorplan-cube.mjs");
  assert.deepEqual(cubeFaces(0, 0).map((f) => f.name), ["cubeTop"]);
  for (const [name, view] of Object.entries(CUBE_VIEWS)) assert.ok(cubeFaces(view.yaw, view.pitch).some((f) => f.name === name), name);
});
test("pieces on each other show one name", async () => {
  const { oneNamePerSpot } = await import("./floorplan-layout.mjs");
  const list = [{ id: "counter", poly: square(0, 0, 1000), area: 10 }, { id: "sink", poly: square(100, 100, 300), area: 1 }, { id: "far", poly: square(3000, 0, 300), area: 1 }];
  assert.deepEqual([...oneNamePerSpot(list, polysOverlap)].sort(), ["counter", "far"]);
});
