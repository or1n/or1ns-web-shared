// DXF reader, plan builder and the 3D maths, on a small made-up two-room drawing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeDxf, parseDxf, DXF_LIMITS } from "./dxf.mjs";
import { planFromDxf, chains } from "./floorplan-build.mjs";
import { solidsOf, paintOrder, projector, facesOf, boxCorners, closedLine } from "./floorplan-3d.mjs";
import { keyCamera, viewBox, START } from "./floorplan-view.mjs";
import { syntheticDxf } from "./floorplan.fixture.mjs";

const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const plan = () => planFromDxf(parseDxf(decodeDxf(bytes(syntheticDxf()))).entities);

test("reads entities, Windows-1252 text and the SOLID corner order", () => {
  const { entities } = parseDxf(decodeDxf(bytes(syntheticDxf())));
  assert.ok(entities.some((e) => e.type === "TEXT" && e.text.endsWith("m²")));
  const solid = entities.find((e) => e.type === "SOLID");
  assert.deepEqual(solid.p, [[0, 0], [100, 0], [100, 3200], [0, 3200]]);
});

test("refuses what is not a drawing and what is too big", () => {
  assert.throws(() => parseDxf("hello\nworld\n"), /not an ASCII DXF/);
  assert.throws(() => parseDxf("0\nEOF\n"), /ENTITIES/);
  assert.throws(() => decodeDxf(new Uint8Array(DXF_LIMITS.bytes + 1)), /too big/);
  assert.throws(() => decodeDxf(bytes("AutoCAD Binary DXF\r\n")), /Binary/);
  assert.throws(() => parseDxf("0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n1e30\n0\nENDSEC\n0\nEOF\n"), /out of range/);
  assert.throws(() => parseDxf(syntheticDxf(), { ...DXF_LIMITS, entities: 2 }), /too many/);
});

test("rooms, doors, windows and fixtures; the title block text is dropped", () => {
  const p = plan();
  assert.deepEqual(p.rooms.map((r) => [r.name, r.area]).sort(), [["Hal", 5.6], ["Studio", 8.4]]);
  assert.equal(p.walls.length, 7);
  assert.equal(p.doors.length, 1);
  const d = p.doors[0];
  assert.deepEqual(d.rect, [3000, 1000, 3100, 1900]);
  assert.deepEqual(d.between.map((id) => p.rooms.find((r) => r.id === id)?.name), ["Studio", "Hal"]);
  assert.deepEqual([d.open, d.closed], [[2150, 1000], [3000, 1850]]);
  assert.equal(p.windows.length, 1);
  assert.deepEqual(p.windows[0].rect, [1000, 0, 2000, 100]);
  assert.equal(p.windows[0].kind, "window");
  assert.equal(p.fixtures.length, 1);
  assert.ok(!JSON.stringify(p).includes("Draughtsman"));
  assert.deepEqual(p.codes.map((c) => c.text), ["CV"]);
});

test("chains loose segments, open outlines included", () => {
  assert.equal(chains([[[0, 0], [10, 0]], [[10, 10], [0, 10]], [[10, 0], [10, 10]]])[0].length, 4);
});

test("door states change the solids; a removed door keeps only the lintel", () => {
  const p = plan();
  const ids = (state) => solidsOf({ ...p, doors: [{ ...p.doors[0], state }] }, { wall: 2600, door: 2300 }).filter((s) => s.id.startsWith("door"));
  assert.deepEqual(ids("open").map((s) => s.kind), ["wall", "door"]);
  assert.deepEqual(ids("removed").map((s) => [s.id, s.z0, s.z1]), [["door-1-lintel", 2300, 2600]]);
  const [a, b] = closedLine(p.doors[0]);
  assert.equal(a[0], b[0]);
  const win = solidsOf(p, { wall: 2600, sill: 900, head: 2100 }).filter((s) => s.id.startsWith("window"));
  assert.deepEqual(win.map((s) => [s.z0, s.z1]), [[0, 900], [2100, 2600], [900, 2100]]);
});

test("camera: top view keeps x and flips y; painter's order goes back to front", () => {
  const top = projector({});
  assert.deepEqual(top(10, 20, 30).map(Math.round), [10, -20, 30]);
  const tilted = projector({ pitch: 60 });
  const near = { id: "near", kind: "wall", z0: 0, z1: 1000, poly: [[0, 0], [100, 0], [100, 100], [0, 100]] };
  const far = { id: "far", kind: "wall", z0: 0, z1: 1000, poly: [[0, 300], [100, 300], [100, 400], [0, 400]] };
  assert.deepEqual(paintOrder([near, far], tilted).map((s) => s.id), ["far", "near"]);
  assert.deepEqual(paintOrder([near, far], projector({ yaw: 180, pitch: 60 })).map((s) => s.id), ["near", "far"]);
  const above = { ...near, id: "above", z0: 1000, z1: 2000 };
  assert.deepEqual(paintOrder([above, near], tilted).map((s) => s.id), ["near", "above"]);
  assert.deepEqual(facesOf(near, tilted).map((f) => f.tone), ["light", "top"]);
});

test("furniture corners, keys and the view box", () => {
  assert.deepEqual(boxCorners({ x: 0, y: 0, width: 200, depth: 100, rotation: 90 })[0].map(Math.round), [50, -100]);
  const c = { ...START, mode: "3d" };
  assert.equal(keyCamera(c, "ArrowLeft").yaw, c.yaw - 15);
  assert.equal(keyCamera(c, "ArrowUp", true).panY < 0, true);
  assert.deepEqual([keyCamera(c, "t").yaw, keyCamera(c, "t").pitch], [0, 0]);
  assert.equal(keyCamera({ ...c, zoom: 3 }, "0").zoom, 1);
  assert.equal(keyCamera(c, "x"), null);
  assert.deepEqual(viewBox([0, 0, 1000, 2000], START), [-800, -1300, 1600, 2600]);
});
