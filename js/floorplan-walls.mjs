// Walls of a plan as one clean body, and the part of a plan that belongs to some rooms only. Pure: no DOM. Millimetres.
// weld() cuts overlapping wall boxes (corners, lintels, sills) into cells that only touch, so the painter can order them and
// no face or line of one wall shows through another. A welded solid carries its visible side parts and real outline edges:
//   sides[i] = [{ z0, z1, ends: [zRanges at the start corner, zRanges at the end corner] }] for the poly edge i.
const SNAP = 10;
const AXIS = 0.5;

/** The box [x0, y0, x1, y1] of a footprint that is an axis-parallel rectangle, else null. */
export function rectOfPoly(poly) {
  if (poly.length !== 4) return null;
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const square = poly.every((p) => (Math.abs(p[0] - box[0]) < AXIS || Math.abs(p[0] - box[2]) < AXIS) && (Math.abs(p[1] - box[1]) < AXIS || Math.abs(p[1] - box[3]) < AXIS));
  return square ? box : null;
}

const union = (ranges) => {
  const out = [];
  for (const [a, b] of [...ranges].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
};
/** What is left of the range after the others are taken out. */
export function subtract([z0, z1], others) {
  const out = [];
  let from = z0;
  for (const [a, b] of others) {
    if (b <= from || a >= z1) continue;
    if (a > from) out.push([from, a]);
    from = Math.max(from, b);
  }
  if (from < z1) out.push([from, z1]);
  return out;
}

/** The wall solids of a list replaced by welded cells; every other solid is passed on. */
export function weld(solids) {
  const boxes = [], rest = [];
  for (const s of solids) {
    const box = s.kind === "wall" ? rectOfPoly(s.poly) : null;
    if (box) boxes.push({ box: box.map((v) => Math.round(v / SNAP) * SNAP), z: [s.z0, s.z1] }); else rest.push(s);
  }
  const lines = (i) => [...new Set(boxes.flatMap((b) => [b.box[i], b.box[i + 2]]))].sort((a, b) => a - b);
  const xs = lines(0), ys = lines(1), cells = new Map();
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2;
      const z = union(boxes.filter((b) => x > b.box[0] && x < b.box[2] && y > b.box[1] && y < b.box[3]).map((b) => b.z));
      if (z.length) cells.set(`${i},${j}`, z);
    }
  }
  const at = (i, j) => cells.get(`${i},${j}`) ?? [];
  // Per side (south, east, north, west): the step to the neighbour across it, and the step along the edge.
  const SIDES = [[[0, -1], [1, 0]], [[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]]];
  /** The open parts of one side of a cell. */
  const open = (i, j, s) => at(i, j).flatMap((range) => subtract(range, at(i + SIDES[s][0][0], j + SIDES[s][0][1])));
  for (const [key, ranges] of cells) {
    const [i, j] = key.split(",").map(Number);
    ranges.forEach(([z0, z1], k) => {
      const sides = SIDES.map(([across, [ax, ay]], s) => subtract([z0, z1], at(i + across[0], j + across[1])).map(([a, b]) => ({
        z0: a, z1: b, ends: [subtract([a, b], open(i - ax, j - ay, s)), subtract([a, b], open(i + ax, j + ay, s))],
      })));
      rest.push({ kind: "wall", id: `wall-c${i}-${j}-${k}`, poly: [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]], z0, z1, sides });
    });
  }
  return rest;
}

const inside = ([x, y], poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
/** Does the segment pass through the box (Liang-Barsky)? @param {number[]} a @param {number[]} b @param {number[]} box */
function crosses(a, b, box) {
  const [ax, ay] = a, [bx, by] = b, [x0, y0, x1, y1] = box;
  let lo = 0, hi = 1;
  for (const [p, q] of [[ax - bx, ax - x0], [bx - ax, x1 - ax], [ay - by, ay - y0], [by - ay, y1 - ay]]) {
    if (!p) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
    if (lo > hi) return false;
  }
  return true;
}
/** Whether the footprint lies in one of the rooms or within `reach` of its edge (so their own walls, doors and windows). */
export function touchesRooms(points, rooms, reach = 160) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const box = [Math.min(...xs) - reach, Math.min(...ys) - reach, Math.max(...xs) + reach, Math.max(...ys) + reach];
  const centre = /** @type {[number, number]} */ ([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]);
  return rooms.some((r) => inside(centre, r.poly) || r.poly.some((a, i) => crosses(a, r.poly[(i + 1) % r.poly.length], box)));
}

/** The next focus after a room is clicked: from "all" it shows that room alone, then rooms go on and off; none or all is "all". */
export function toggleFocus(focus, id, all) {
  const next = !focus.length ? [id] : focus.includes(id) ? focus.filter((x) => x !== id) : [...focus, id];
  return next.length >= all.length ? [] : next;
}
