import { test } from "node:test";
import assert from "node:assert/strict";
import { preset, saveHome, goHome, zoomToPiece, visiblePieces, hidePiece, isolatePiece, showAll, openedPlan } from "./floorplan-camera.mjs";

const cam = { mode: "2d", yaw: -30, pitch: 50, zoom: 1, panX: 0, panY: 0, hidden: [], only: null };
const pieces = [{ id: "a" }, { id: "b" }];

test("presets look at the whole plan from the top, the front or a corner", () => {
  assert.deepEqual([preset(cam, "top").pitch, preset(cam, "front").yaw, preset(cam, "iso").yaw], [0, 0, -45]);
  assert.equal(preset({ ...cam, zoom: 3 }, "iso").zoom, 1);
  assert.equal(preset(cam, "nope"), cam);
});

test("the home view comes back after it was saved", () => {
  const saved = saveHome({ ...cam, zoom: 2, panX: 500 });
  const back = goHome({ ...saved, zoom: 5, panX: 0, mode: "3d" });
  assert.deepEqual([back.zoom, back.panX, back.mode], [2, 500, "2d"]);
  assert.equal(goHome({ ...cam, zoom: 4, home: { zoom: "x" } }).zoom, 1);
});

test("zoom to a piece centres it", () => {
  const c = zoomToPiece(cam, { x: 1000, y: 3000, width: 600, depth: 400, rotation: 0 }, [0, 0, 8000, 4000]);
  assert.deepEqual([c.panX, c.panY], [-3000, -1000]);
  assert.ok(c.zoom > 3 && c.zoom <= 8);
});

test("hide, isolate and show all", () => {
  assert.deepEqual(visiblePieces(hidePiece(cam, "a"), pieces).map((f) => f.id), ["b"]);
  assert.deepEqual(visiblePieces(isolatePiece(cam, "a"), pieces).map((f) => f.id), ["a"]);
  assert.equal(visiblePieces(isolatePiece(isolatePiece(cam, "a"), "a"), pieces).length, 2);
  assert.equal(visiblePieces({ ...cam, only: "gone" }, pieces).length, 2);
  assert.equal(visiblePieces(showAll(hidePiece(cam, "a")), pieces).length, 2);
});

test("all doors open is a view only", () => {
  const plan = { doors: [{ state: "closed" }, { state: "removed" }] };
  assert.deepEqual(openedPlan(plan, { openDoors: true }).doors.map((d) => d.state), ["open", "removed"]);
  assert.equal(plan.doors[0].state, "closed");
  assert.equal(openedPlan(plan, {}), plan);
});

test("an unchanged camera is drawn again, so a tape point or a dragged piece shows", async () => {
  const { onlyReframes } = await import("./floorplan-camera.mjs");
  const cam = { zoom: 1, panX: 0, panY: 0, yaw: 0 };
  assert.equal(onlyReframes(cam, { ...cam }), false);
  assert.equal(onlyReframes(cam, { ...cam, panX: 5 }), true);
  assert.equal(onlyReframes(cam, { ...cam, panX: 5, yaw: 1 }), false);
});
