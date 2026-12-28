// A small solid model and its picture, for "look at the thing" pages: parts (boxes, extrusions, cylinders, triangle meshes), build
// steps, moving scenes, an exploded view, and a z-buffer renderer into an RGBA array (orthographic, the camera of floorplan-3d).
// Pure: no DOM. Units are whatever the model uses (millimetres in our apps), z is up. The viewer is model-viewer.mjs.
//
// model = { parts: [{ id, name, color, group?, box?: [x0,y0,z0,x1,y1,z1], prism?: { points: [[x,y]], z0, z1 },
//                     cyl?: { axis: "x"|"y"|"z", c: [a,b], r, from, to }, mesh?: { v: [x,y,z, ...], t: [a,b,c, ...] } }],
//           view?: { yaw, pitch, zoom },   // the start view of the viewer
//           groups?: { group: name },   // the row a group gets in the viewer's parts list
//           steps?: [{ title, note?, add?: [partId], from?: "x"|"-x"|"y"|"-y"|"z"|"-z" }],
//           scenes?: [{ title, duration, tracks: [{ parts: [partId or group], type: "slide"|"turn", axis?, pivot?, keys: [[t, value]] }],
//                       captions?: [[t, text]] }] }
// Titles, names, notes and captions are a string or { en, nl }. A slide value is [dx,dy,dz], a turn value is degrees. A part's turns
// (in the order of the tracks) are applied first, then the sum of its slides, so a pivot travels with the part.
import { projector } from "./floorplan-3d.mjs";

export const MODEL_LIMITS = { parts: 400, triangles: 60000, steps: 60, scenes: 12, tracks: 40, keys: 60, coord: 1e6 };
const AXES = { x: 0, y: 1, z: 2 };

/** The text of a string-or-{en,nl} value in a language. */
export const textOf = (value, lang = "en") => (typeof value === "string" ? value : (value?.[lang] ?? value?.en ?? value?.nl ?? ""));

const num = (n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= MODEL_LIMITS.coord;
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(num);
const isText = (v) => (typeof v === "string" && v.length <= 2000) || (!!v && typeof v === "object" && ["en", "nl"].every((k) => v[k] === undefined || (typeof v[k] === "string" && v[k].length <= 2000)));

/** "" when the model is well formed, else the first thing that is wrong with it. */
export function modelError(model) {
  if (!model || typeof model !== "object" || !Array.isArray(model.parts)) return "The model has no parts list";
  if (model.parts.length > MODEL_LIMITS.parts) return `At most ${MODEL_LIMITS.parts} parts`;
  const ids = new Set(), groups = new Set();
  let triangles = 0;
  for (const p of model.parts) {
    if (typeof p?.id !== "string" || !p.id || p.id.length > 60 || ids.has(p.id)) return "Every part needs its own id";
    ids.add(p.id);
    if (p.group) groups.add(p.group);
    if (!isText(p.name ?? "") || !/^#[0-9a-f]{6}$/i.test(p.color ?? "")) return `Part ${p.id}: name or colour is wrong`;
    if (p.box) { if (!nums(p.box, 6) || [0, 1, 2].some((i) => p.box[i + 3] <= p.box[i])) return `Part ${p.id}: the box has no size`; triangles += 12; }
    else if (p.prism) { const { points, z0, z1 } = p.prism; if (!Array.isArray(points) || points.length < 3 || points.length > 200 || !points.every((q) => nums(q, 2)) || !num(z0) || !num(z1) || z1 <= z0) return `Part ${p.id}: the outline is wrong`; triangles += points.length * 4; }
    else if (p.cyl) { const { axis, c, r, from, to } = p.cyl; if (!(axis in AXES) || !nums(c, 2) || !num(r) || r <= 0 || !num(from) || !num(to) || to <= from) return `Part ${p.id}: the cylinder is wrong`; triangles += 96; }
    else if (p.mesh) {
      const { v, t } = p.mesh;
      if (!Array.isArray(v) || !Array.isArray(t) || v.length % 3 || t.length % 3 || !v.every(num) || !t.every((i) => Number.isInteger(i) && i >= 0 && i < v.length / 3)) return `Part ${p.id}: the mesh is wrong`;
      triangles += t.length / 3;
    } else return `Part ${p.id}: no shape`;
  }
  if (triangles > MODEL_LIMITS.triangles) return "The model is too detailed";
  const steps = model.steps ?? [], scenes = model.scenes ?? [];
  if (!Array.isArray(steps) || steps.length > MODEL_LIMITS.steps) return "Too many steps";
  for (const s of steps) if (!isText(s?.title) || (s.add && !s.add.every((id) => ids.has(id))) || (s.from && !/^-?[xyz]$/.test(s.from))) return "A step is wrong";
  if (!Array.isArray(scenes) || scenes.length > MODEL_LIMITS.scenes) return "Too many scenes";
  for (const sc of scenes) {
    if (!isText(sc?.title) || !num(sc.duration) || sc.duration <= 0 || !Array.isArray(sc.tracks) || sc.tracks.length > MODEL_LIMITS.tracks) return "A scene is wrong";
    for (const tr of sc.tracks) {
      if (!Array.isArray(tr.parts) || !tr.parts.every((id) => ids.has(id) || groups.has(id)) || !["slide", "turn"].includes(tr.type)) return "A movement names a part that is not there";
      if (tr.type === "turn" && (!(tr.axis in AXES) || !nums(tr.pivot, 3))) return "A turn needs an axis and a pivot";
      if (!Array.isArray(tr.keys) || !tr.keys.length || tr.keys.length > MODEL_LIMITS.keys || !tr.keys.every((k) => num(k?.[0]) && (tr.type === "turn" ? num(k[1]) : nums(k[1], 3)))) return "A movement has wrong key times";
    }
  }
  return "";
}

/** Fan triangles of a vertical prism (convex or simple outline), by ear clipping the caps. */
function prismMesh(points, z0, z1) {
  const area = points.reduce((s, a, i) => { const b = points[(i + 1) % points.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  const poly = area >= 0 ? points : [...points].reverse();
  const n = poly.length, v = [], t = [];
  for (const z of [z0, z1]) for (const p of poly) v.push([p[0], p[1], z]);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const rest = poly.map((_, i) => i);
  while (rest.length > 2) {
    let ear = rest.findIndex((b, k) => {
      const a = rest[(k + rest.length - 1) % rest.length], c = rest[(k + 1) % rest.length];
      if (cross(poly[a], poly[b], poly[c]) <= 0) return false;
      return !rest.some((q) => q !== a && q !== b && q !== c && cross(poly[a], poly[b], poly[q]) >= 0 && cross(poly[b], poly[c], poly[q]) >= 0 && cross(poly[c], poly[a], poly[q]) >= 0);
    });
    if (ear < 0) ear = 0;
    const a = rest[(ear + rest.length - 1) % rest.length], b = rest[ear], c = rest[(ear + 1) % rest.length];
    t.push([a, c, b], [a + n, b + n, c + n]);
    rest.splice(ear, 1);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; t.push([i, j, j + n], [i, j + n, i + n]); }
  return { v, t };
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** { v: [[x,y,z]], t: [[a,b,c]] } of one part, wound outward. */
export function partMesh(part) {
  if (part.box) { const [x0, y0, z0, x1, y1, z1] = part.box; return prismMesh(rect(x0, y0, x1, y1), z0, z1); }
  if (part.prism) return prismMesh(part.prism.points, part.prism.z0, part.prism.z1);
  if (part.cyl) {
    const { axis, c, r, from, to } = part.cyl;
    const ring = Array.from({ length: 24 }, (_, i) => [c[0] + r * Math.cos((i * Math.PI) / 12), c[1] + r * Math.sin((i * Math.PI) / 12)]);
    const m = prismMesh(ring, from, to);
    // the cylinder is made along z and turned onto its axis; c is (y,z) for x, (x,z) for y, (x,y) for z
    if (axis === "x") m.v = m.v.map(([a, b, h]) => [h, a, b]);
    if (axis === "y") { m.v = m.v.map(([a, b, h]) => [a, h, b]); m.t = m.t.map(([a, b, d]) => [a, d, b]); }
    return m;
  }
  const v = [], t = [], { mesh } = part;
  for (let i = 0; i < mesh.v.length; i += 3) v.push([mesh.v[i], mesh.v[i + 1], mesh.v[i + 2]]);
  for (let i = 0; i < mesh.t.length; i += 3) t.push([mesh.t[i], mesh.t[i + 1], mesh.t[i + 2]]);
  return { v, t };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normalOf = (a, b, c) => { const u = sub(b, a), w = sub(c, a), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

/** Which triangle edges are real edges of the shape (a fold sharper than 30 degrees, or an open side): bit k is edge k to k+1. */
export function hardEdges({ v, t }) {
  const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)},${p[2].toFixed(3)}`;
  const normals = t.map(([a, b, c]) => normalOf(v[a], v[b], v[c])), seen = new Map(), mask = new Uint8Array(t.length);
  t.forEach((tri, i) => {
    for (let k = 0; k < 3; k++) {
      const a = key(v[tri[k]]), b = key(v[tri[(k + 1) % 3]]), id = a < b ? `${a}|${b}` : `${b}|${a}`;
      const other = seen.get(id);
      if (!other) { seen.set(id, [i, k]); mask[i] |= 1 << k; continue; }
      const [j, m] = other, n = normals[j];
      if (n[0] * normals[i][0] + n[1] * normals[i][1] + n[2] * normals[i][2] > 0.866) mask[j] &= ~(1 << m);
    }
  });
  return mask;
}

const prepared = new WeakMap();
/** Meshes, edges, centres and the overall box of a model, made once. */
export function prepare(model) {
  let p = prepared.get(model);
  if (p) return p;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const parts = model.parts.map((part) => {
    const mesh = partMesh(part), a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    for (const q of mesh.v) for (let i = 0; i < 3; i++) { if (q[i] < a[i]) a[i] = q[i]; if (q[i] > b[i]) b[i] = q[i]; }
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i]); hi[i] = Math.max(hi[i], b[i]); }
    return { part, mesh, edges: hardEdges(mesh), min: a, max: b, centre: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] };
  });
  const centre = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  p = { parts, min: lo, max: hi, centre, size: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1 };
  prepared.set(model, p);
  return p;
}

const smooth = (t) => t * t * (3 - 2 * t);
/** The value of a key list at time t: held before the first and after the last, eased between. */
export function valueAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b] = keys[i];
    if (t > t1) continue;
    const [t0, a] = keys[i - 1], f = smooth((t - t0) / (t1 - t0 || 1));
    return Array.isArray(a) ? a.map((x, k) => x + (b[k] - x) * f) : a + (b - a) * f;
  }
  return keys[keys.length - 1][1];
}
export const captionAt = (scene, t) => [...(scene?.captions ?? [])].reverse().find(([at]) => at <= t + 1e-9)?.[1] ?? "";

function turnPoint(q, axis, pivot, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), i = (AXES[axis] + 1) % 3, j = (AXES[axis] + 2) % 3, out = [...q];
  const u = q[i] - pivot[i], w = q[j] - pivot[j];
  out[i] = pivot[i] + u * c - w * s;
  out[j] = pivot[j] + u * s + w * c;
  return out;
}

/**
 * The parts to draw, moved: { part, v, mesh, edges, fresh }.
 * view: { hidden?: Set of part ids or groups, explode?: 0..1, step?: number (build steps: parts of later steps are left out, those of
 * this step come in from their side and are marked), progress?: 0..1 of this step's approach, scene?: number, time?: number }
 */
export function poseAt(model, view = {}) {
  const prep = prepare(model), steps = model.steps ?? [];
  const building = view.step !== undefined && view.step !== null && steps.length > 0;
  const stepOf = new Map();
  if (building) steps.forEach((s, i) => (s.add ?? []).forEach((id) => { if (!stepOf.has(id)) stepOf.set(id, i); }));
  const scene = view.scene === undefined || view.scene === null ? null : model.scenes?.[view.scene];
  const out = [];
  for (const p of prep.parts) {
    const { id, group } = p.part;
    if (view.hidden?.has(id) || (group && view.hidden?.has(group))) continue;
    const added = stepOf.get(id);
    if (building && added !== undefined && added > view.step) continue;
    const shift = [0, 0, 0], fresh = building && added === view.step;
    if (fresh) {
      const from = steps[view.step].from, left = 1 - smooth(Math.min(1, view.progress ?? 1));
      if (from && left > 0) shift[AXES[from.at(-1)]] += (from[0] === "-" ? -1 : 1) * left * prep.size * 0.35;
    }
    if (view.explode) for (let i = 0; i < 3; i++) shift[i] += (p.centre[i] - prep.centre[i]) * view.explode * 0.9;
    const turns = [];
    for (const tr of scene?.tracks ?? []) {
      if (!tr.parts.includes(id) && !(group && tr.parts.includes(group))) continue;
      const value = valueAt(tr.keys, view.time ?? 0);
      if (tr.type === "turn") turns.push([tr.axis, tr.pivot, value]);
      else for (let i = 0; i < 3; i++) shift[i] += value[i];
    }
    const v = p.mesh.v.map((q) => {
      let r = q;
      for (const [axis, pivot, deg] of turns) r = turnPoint(r, axis, pivot, deg);
      return [r[0] + shift[0], r[1] + shift[1], r[2] + shift[2]];
    });
    out.push({ part: p.part, v, mesh: p.mesh, edges: p.edges, fresh });
  }
  return out;
}

/** The zoom (pixels per unit) at which the whole model fits the picture from any side. */
export const fitScale = (model, width, height) => (Math.min(width, height) * 0.92) / prepare(model).size;

export const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Draws posed parts. cam: { yaw, pitch, zoom (times fit), panX, panY (pixels) }. options: { model, width, height, highlight? (part id),
 * mark? ([r,g,b] for this step's new parts) }. Returns { data: RGBA (transparent where nothing is), ids: part index + 1 per pixel }.
 */
export function renderModel(posed, cam, { model, width, height, highlight = null, mark = [242, 140, 30] }) {
  const prep = prepare(model);
  const project = projector({ yaw: cam.yaw, pitch: cam.pitch, centre: [prep.centre[0], prep.centre[1]] });
  const k = fitScale(model, width, height) * (cam.zoom ?? 1);
  const [cx, cy] = project(prep.centre[0], prep.centre[1], prep.centre[2]);
  const ox = width / 2 + (cam.panX ?? 0) - cx * k, oy = height / 2 + (cam.panY ?? 0) - cy * k;
  const data = new Uint8ClampedArray(width * height * 4), depth = new Float32Array(width * height).fill(-Infinity), ids = new Uint16Array(width * height);
  const light = [0.35, -0.5, 0.79];
  const pix = (x, y, z, rgb, id) => {
    const i = y * width + x;
    if (z <= depth[i]) return;
    depth[i] = z; ids[i] = id;
    data[i * 4] = rgb[0]; data[i * 4 + 1] = rgb[1]; data[i * 4 + 2] = rgb[2]; data[i * 4 + 3] = 255;
  };
  const screen = posed.map((o) => o.v.map((q) => { const [x, y, z] = project(q[0], q[1], q[2]); return [x * k + ox, y * k + oy, z * k]; }));
  const colours = posed.map((o) => {
    let base = hexRgb(o.part.color);
    if (o.fresh) base = base.map((c, i) => c * 0.35 + mark[i] * 0.65);
    if (highlight && o.part.id !== highlight) base = base.map((c) => c * 0.3 + 160 * 0.7);
    return base;
  });
  posed.forEach((o, n) => {
    const s = screen[n];
    for (const [a, b, c] of o.mesh.t) {
      const p = s[a], q = s[b], r = s[c];
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (Math.abs(area) < 1e-9) continue;
      const nv = normalOf(o.v[a], o.v[b], o.v[c]);
      const shade = 0.45 + 0.55 * Math.abs(nv[0] * light[0] + nv[1] * light[1] + nv[2] * light[2]);
      const rgb = colours[n].map((x) => x * shade);
      const x0 = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))), x1 = Math.min(width - 1, Math.ceil(Math.max(p[0], q[0], r[0])));
      const y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))), y1 = Math.min(height - 1, Math.ceil(Math.max(p[1], q[1], r[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w1 = ((px - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (py - p[1])) / area;
        const w2 = ((q[0] - p[0]) * (py - p[1]) - (px - p[0]) * (q[1] - p[1])) / area;
        if (w1 < -1e-6 || w2 < -1e-6 || w1 + w2 > 1 + 1e-6) continue;
        pix(x, y, p[2] + w1 * (q[2] - p[2]) + w2 * (r[2] - p[2]), rgb, n + 1);
      }
    }
  });
  // edges on top, a hair nearer than their faces
  posed.forEach((o, n) => {
    const s = screen[n], rgb = colours[n].map((c) => c * 0.35);
    o.mesh.t.forEach((tri, i) => {
      for (let e = 0; e < 3; e++) {
        if (!(o.edges[i] & (1 << e))) continue;
        const a = s[tri[e]], b = s[tri[(e + 1) % 3]];
        const len = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1;
        for (let j = 0; j <= len; j++) {
          const f = j / len, x = Math.floor(a[0] + (b[0] - a[0]) * f), y = Math.floor(a[1] + (b[1] - a[1]) * f);
          if (x >= 0 && y >= 0 && x < width && y < height) pix(x, y, a[2] + (b[2] - a[2]) * f + 1.5, rgb, n + 1);
        }
      }
    });
  });
  return { data, ids };
}
