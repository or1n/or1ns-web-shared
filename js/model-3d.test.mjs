import test from "node:test";
import assert from "node:assert/strict";
import { modelError, partMesh, hardEdges, prepare, poseAt, valueAt, captionAt, renderModel, textOf } from "./model-3d.mjs";

const box = (id, b, extra = {}) => ({ id, name: id, color: "#808080", box: b, ...extra });
const model = {
  parts: [box("base", [0, 0, 0, 10, 10, 2]), box("flap", [0, 0, 2, 10, 2, 4], { group: "moving" })],
  steps: [{ title: "Base", add: ["base"] }, { title: "Flap", add: ["flap"], from: "z" }],
  scenes: [{ title: "Flip", duration: 4, tracks: [{ parts: ["moving"], type: "turn", axis: "x", pivot: [0, 0, 2], keys: [[1, 0], [2, 90]] }, { parts: ["flap"], type: "slide", keys: [[0, [0, 0, 0]], [4, [8, 0, 0]]] }], captions: [[0, "closed"], [2, "open"]] }],
};
const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
/** Volume by the divergence theorem: positive when every triangle faces outward. */
const volume = ({ v, t }) => t.reduce((s, [a, b, c]) => s + (v[a][0] * (v[b][1] * v[c][2] - v[b][2] * v[c][1]) - v[a][1] * (v[b][0] * v[c][2] - v[b][2] * v[c][0]) + v[a][2] * (v[b][0] * v[c][1] - v[b][1] * v[c][0])) / 6, 0);

test("a good model passes, wrong ones say why", () => {
  assert.equal(modelError(model), "");
  assert.match(modelError({ parts: [box("a", [0, 0, 0, 0, 1, 1])] }), /no size/);
  assert.match(modelError({ parts: [box("a", [0, 0, 0, 1, 1, 1]), box("a", [0, 0, 0, 1, 1, 1])] }), /own id/);
  assert.match(modelError({ ...model, scenes: [{ title: "x", duration: 1, tracks: [{ parts: ["nothing"], type: "slide", keys: [[0, [0, 0, 0]]] }] }] }), /not there/);
  assert.match(modelError({ parts: [{ id: "m", name: "m", color: "#000000", mesh: { v: [0, 0, 0], t: [0, 1, 2] } }] }), /mesh/);
});

test("shapes are closed and face outward; an L-shaped outline keeps its area", () => {
  assert.ok(Math.abs(volume(partMesh(box("a", [0, 0, 0, 2, 3, 4]))) - 24) < 1e-9);
  const l = partMesh({ prism: { points: [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]], z0: 0, z1: 2 } });
  assert.ok(Math.abs(volume(l) - 14) < 1e-9);
  for (const axis of ["x", "y", "z"]) assert.ok(volume(partMesh({ cyl: { axis, c: [0, 0], r: 1, from: 0, to: 1 } })) > 3);
});

test("only the folds are drawn as edges: a box has 12, the face diagonals are not edges", () => {
  const mesh = partMesh(box("a", [0, 0, 0, 1, 1, 1])), mask = hardEdges(mesh);
  const drawn = new Set();
  mesh.t.forEach((tri, i) => { for (let k = 0; k < 3; k++) if (mask[i] & (1 << k)) drawn.add([mesh.v[tri[k]], mesh.v[tri[(k + 1) % 3]]].map(String).sort().join("|")); });
  assert.equal(drawn.size, 12);
});

test("keys are held outside their time and eased between; captions follow", () => {
  assert.equal(valueAt([[1, 0], [2, 90]], 0), 0);
  assert.equal(valueAt([[1, 0], [2, 90]], 1.5), 45);
  assert.equal(valueAt([[1, 0], [2, 90]], 9), 90);
  assert.equal(captionAt(model.scenes[0], 1), "closed");
  assert.equal(captionAt(model.scenes[0], 3), "open");
  assert.equal(textOf({ en: "Door", nl: "Deur" }, "nl"), "Deur");
});

test("build steps add parts, a new part comes from its side, hidden parts are left out", () => {
  assert.deepEqual(poseAt(model, { step: 0 }).map((o) => o.part.id), ["base"]);
  const start = poseAt(model, { step: 1, progress: 0 })[1], end = poseAt(model, { step: 1, progress: 1 })[1];
  assert.ok(start.fresh && start.v[0][2] > end.v[0][2]);
  assert.deepEqual(poseAt(model, { hidden: new Set(["moving"]) }).map((o) => o.part.id), ["base"]);
});

test("a scene turns about its pivot first and then slides", () => {
  const corner = () => poseAt(model, { scene: 0, time: 4 })[1].v;
  // the turn takes +y to +z about (y 0, z 2); the slide is 8 along x
  assert.ok(corner().some((q) => near(q, [18, 0, 4])));
  assert.ok(prepare(model).size > 14);
});

test("the picture has the model on it, the nearer part wins and ids say which", () => {
  const two = { parts: [box("low", [0, 0, 0, 10, 10, 1]), box("top", [3, 3, 5, 7, 7, 6], { color: "#ff0000" })] };
  const { data, ids } = renderModel(poseAt(two), { yaw: 0, pitch: 0, zoom: 1 }, { model: two, width: 100, height: 100 });
  const mid = 50 * 100 + 50;
  assert.equal(ids[mid], 2);
  assert.ok(data[mid * 4] > data[mid * 4 + 1] && data[mid * 4 + 3] === 255);
  assert.equal(data[3], 0);
});
