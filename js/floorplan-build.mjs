// Turns the entities of a 2D floor drawing (shared/js/dxf.mjs) into a floor plan: walls, windows, doors, rooms and fixtures. Pure.
//   const plan = planFromDxf(parseDxf(text).entities, { layers: { wall: /WAND|WALL/i } });
// Millimetres, y up. Which layer is what comes from `layers` (patterns; the defaults know the common Dutch and English names).
// Privacy: no text of the drawing is kept except room names, their areas and short fixture codes inside a room, so a title block,
// a drafter's name or a date never ends up in the plan.

export const DEFAULT_LAYERS = {
  wall: /WAND|MUUR|WALL/i, door: /DEUR|DOOR/i, window: /KOZIJN|RAAM|WINDOW|GLAZ/i,
  room: /RUIMTE|ROOM|AREA|SPACE/i, balcony: /BALKON|BALCONY|TERRAS|TERRACE/i,
  fixture: /INRICHTING|SANITAIR|INSTALLATIE|AANSLUIT|RADIATOR|FURN|SANITARY|FIXT/i, skip: /MAATVOER|DIMENSION|DIM/i,
};

const EPS = 2;
const round = (v) => Math.round(v * 10) / 10 || 0;
const rp = (p) => [round(p[0]), round(p[1])];
export const bboxOf = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
export function areaOf(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}
export function inPoly(point, poly) {
  const x = point[0], y = point[1];
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Joins loose segments into chains by their end points. A chain that ends where it starts, or has at least 3 points, is an outline. */
export function chains(segments) {
  const key = (p) => `${Math.round(p[0] / EPS)},${Math.round(p[1] / EPS)}`;
  const ends = new Map();
  segments.forEach((s, i) => { for (const p of [s[0], s[1]]) (ends.get(key(p)) ?? ends.set(key(p), []).get(key(p))).push(i); });
  const used = new Set(), out = [];
  // Open chains are started at their loose end.
  const order = [...segments.keys()].sort((a, b) => Math.min(...segments[a].map((p) => ends.get(key(p)).length)) - Math.min(...segments[b].map((p) => ends.get(key(p)).length)));
  for (const i of order) {
    if (used.has(i)) continue;
    used.add(i);
    let [a, b] = segments[i];
    if (ends.get(key(b)).length === 1) [a, b] = [b, a];
    const chain = [a, b];
    for (;;) {
      const tail = chain[chain.length - 1];
      if (key(tail) === key(chain[0])) { chain.pop(); break; }
      const next = ends.get(key(tail)).find((j) => !used.has(j));
      if (next === undefined) break;
      used.add(next);
      const [p, q] = segments[next];
      chain.push(key(p) === key(tail) ? q : p);
    }
    if (chain.length >= 3) out.push(chain);
  }
  return out;
}

const segmentsOf = (e) => {
  if (e.type === "LINE") return [e.p];
  if (e.type === "POLYLINE" || e.type === "SOLID") return e.p.slice(0, e.closed ? undefined : -1).map((p, i) => [p, e.p[(i + 1) % e.p.length]]);
  return [];
};

// Short capitals ("KT", "CV", "WM") are fixture codes, never a room name.
const CODE_TEXT = /^[A-Z0-9]{1,3}$/;
const AREA_TEXT = /^([0-9]{1,4}(?:[.,][0-9]{1,2})?)\s*m(?:²|2)?$/i;

function findRooms(entities, layers) {
  const isRoom = (e) => layers.room.test(e.layer), isBalcony = (e) => layers.balcony.test(e.layer);
  const outlines = [...chains(entities.filter((e) => isRoom(e) && e.type !== "SOLID" && e.type !== "TEXT").flatMap(segmentsOf)),
    ...chains(entities.filter(isBalcony).flatMap(segmentsOf))];
  const polys = outlines.map((poly) => ({ poly, area: areaOf(poly), texts: [] })).filter((o) => o.area > 100 * 100);
  const loose = [];
  for (const t of entities) {
    if (t.type !== "TEXT" || !t.text || layers.skip.test(t.layer)) continue;
    const at = [t.p[0][0] + 1, t.p[0][1] + t.height / 2];
    const home = polys.filter((o) => inPoly(at, o.poly)).sort((a, b) => a.area - b.area)[0];
    if (home) home.texts.push(t); else loose.push(t);
  }
  const rooms = [], codes = [];
  for (const o of polys.sort((a, b) => bboxOf(b.poly)[3] - bboxOf(a.poly)[3] || bboxOf(a.poly)[0] - bboxOf(b.poly)[0])) {
    let stated = null;
    const texts = [];
    for (const t of o.texts) {
      const m = AREA_TEXT.exec(t.text);
      if (m) stated = Number(m[1].replace(",", "."));
      else texts.push(t);
    }
    // The name is the tallest text of a room layer in the outline ("Hal" is as short as a code); other short texts are fixture codes.
    const title = texts.filter((t) => (isRoom(t) || isBalcony(t)) && t.text.length >= 2 && t.text.length <= 40 && !CODE_TEXT.test(t.text)).sort((a, b) => b.height - a.height)[0];
    const name = title?.text;
    for (const t of texts) if (t !== title && name && t.text.length <= 3) codes.push({ at: rp(t.p[0]), text: t.text });
    if (!name) continue;
    rooms.push({ id: `room-${rooms.length + 1}`, name, poly: o.poly.map(rp), area: stated ?? Math.round(o.area / 1e5) / 10 });
  }
  return { rooms, codes };
}

/** The opening in the walls around a line along one axis: { along: [from, to], cross: [from, to] } or null. */
function gapAt(walls, axis, at, mid, maxLength) {
  const other = 1 - axis;
  const row = walls.map((w) => w.box).filter((b) => b[other] - EPS <= at && at <= b[other + 2] + EPS);
  const before = row.filter((b) => b[axis + 2] <= mid + EPS).sort((a, b) => b[axis + 2] - a[axis + 2])[0];
  const after = row.filter((b) => b[axis] >= mid - EPS).sort((a, b) => a[axis] - b[axis])[0];
  if (!before || !after) return null;
  const along = [before[axis + 2], after[axis]];
  if (along[1] - along[0] > maxLength) return null;
  return { along, cross: [Math.max(before[other], after[other]), Math.min(before[other + 2], after[other + 2])] };
}
const rectOf = (axis, gap) => (axis === 0 ? [gap.along[0], gap.cross[0], gap.along[1], gap.cross[1]] : [gap.cross[0], gap.along[0], gap.cross[1], gap.along[1]]).map(round);

function findDoors(entities, layers, walls, rooms) {
  const mine = entities.filter((e) => layers.door.test(e.layer));
  const leaves = mine.filter((e) => e.type === "LINE");
  const doors = [];
  for (const arc of mine.filter((e) => e.type === "ARC" && e.r > 200)) {
    const c = arc.p[0];
    const tip = (deg) => [c[0] + arc.r * Math.cos((deg * Math.PI) / 180), c[1] + arc.r * Math.sin((deg * Math.PI) / 180)];
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= 5;
    const ends = [tip(arc.a0), tip(arc.a1)];
    // The drawn leaf is the open position; the other end of the swing is the closed one.
    let openAt = 1;
    for (const l of leaves) {
      const far = near(l.p[0], c) ? l.p[1] : near(l.p[1], c) ? l.p[0] : null;
      if (far) openAt = near(far, ends[0]) ? 0 : 1;
    }
    const open = ends[openAt], closed = ends[1 - openAt];
    const axis = Math.abs(closed[0] - c[0]) >= Math.abs(closed[1] - c[1]) ? 0 : 1;
    const mid = (c[axis] + closed[axis]) / 2;
    const gap = gapAt(walls, axis, c[1 - axis], mid, arc.r * 1.5 + 100);
    const centre = gap ? (gap.cross[0] + gap.cross[1]) / 2 : c[1 - axis];
    const reach = (gap ? (gap.cross[1] - gap.cross[0]) / 2 : 0) + 150;
    const side = (s) => { const p = axis === 0 ? [mid, centre + s * reach] : [centre + s * reach, mid]; return rooms.find((r) => inPoly(p, r.poly))?.id ?? null; };
    doors.push({ id: `door-${doors.length + 1}`, hinge: rp(c), open: rp(open), closed: rp(closed), radius: round(arc.r), rect: gap ? rectOf(axis, gap) : null, between: [side(-1), side(1)] });
  }
  return doors;
}

function findWindows(entities, layers, walls, rooms) {
  const lines = entities.filter((e) => layers.window.test(e.layer)).flatMap(segmentsOf).map((p) => ({ p, box: bboxOf(p) }));
  const touch = (a, b) => a[0] <= b[2] + EPS && b[0] <= a[2] + EPS && a[1] <= b[3] + EPS && b[1] <= a[3] + EPS;
  let groups = [];
  for (const l of lines) {
    const hit = groups.filter((g) => g.some((o) => touch(o.box, l.box)));
    groups = [...groups.filter((g) => !hit.includes(g)), [...hit.flat(), l]];
  }
  const out = [];
  for (const g of groups) {
    const all = bboxOf(g.flatMap((l) => l.p));
    const axis = all[2] - all[0] >= all[3] - all[1] ? 0 : 1, other = 1 - axis;
    const length = all[axis + 2] - all[axis];
    if (length < 200) continue;
    // Only long lines along the window say how deep it is: an opening arrow sticks out and is left out.
    const long = g.filter((l) => Math.abs(l.p[0][other] - l.p[1][other]) <= EPS && Math.abs(l.p[0][axis] - l.p[1][axis]) >= length * 0.3);
    if (!long.length) continue;
    const at = long.map((l) => l.p[0][other]);
    let cross = [Math.min(...at), Math.max(...at)];
    const mid = (cross[0] + cross[1]) / 2;
    const wall = walls.map((w) => w.box).find((b) => b[other] - EPS <= mid && mid <= b[other + 2] + EPS && (Math.abs(b[axis + 2] - all[axis]) <= 5 || Math.abs(b[axis] - all[axis + 2]) <= 5));
    if (wall) cross = [wall[other], wall[other + 2]];
    const rect = rectOf(axis, { along: [all[axis], all[axis + 2]], cross });
    const centre = [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2];
    const outside = [-1, 1].map((s) => (axis === 0 ? [centre[0], centre[1] + s * ((cross[1] - cross[0]) / 2 + 200)] : [centre[0] + s * ((cross[1] - cross[0]) / 2 + 200), centre[1]]));
    const glassDoor = rooms.some((r) => layers.balcony.test(r.name) && outside.some((p) => inPoly(p, r.poly)));
    // Two sliding panels in one wall opening are one window.
    const same = out.find((w) => w.rect[0] <= rect[2] && rect[0] <= w.rect[2] && w.rect[1] <= rect[3] && rect[1] <= w.rect[3]);
    if (same) {
      same.rect = [Math.min(same.rect[0], rect[0]), Math.min(same.rect[1], rect[1]), Math.max(same.rect[2], rect[2]), Math.max(same.rect[3], rect[3])];
      same.lines.push(...g.map((l) => l.p.map(rp)));
      continue;
    }
    out.push({ id: `window-${out.length + 1}`, rect, kind: glassDoor ? "door" : "window", lines: g.map((l) => l.p.map(rp)) });
  }
  return out;
}

/** @param {any[]} entities @param {{ layers?: Partial<typeof DEFAULT_LAYERS> }} [o] */
export function planFromDxf(entities, { layers: custom = {} } = {}) {
  const layers = { ...DEFAULT_LAYERS, ...custom };
  const walls = entities.filter((e) => layers.wall.test(e.layer) && (e.type === "SOLID" || (e.type === "POLYLINE" && e.closed && e.p.length >= 3)))
    .map((e) => ({ poly: e.p.map(rp), box: bboxOf(e.p.map(rp)) }));
  if (!walls.length) throw new Error("No walls found in the drawing (filled shapes on a wall layer)");
  const { rooms, codes } = findRooms(entities, layers);
  const doors = findDoors(entities, layers, walls, rooms);
  const windows = findWindows(entities, layers, walls, rooms);
  const fixtures = [];
  for (const e of entities) {
    if (!layers.fixture.test(e.layer) || layers.skip.test(e.layer)) continue;
    if (e.type === "CIRCLE") fixtures.push({ circle: [...rp(e.p[0]), round(e.r)] });
    else if (e.type === "ARC") fixtures.push({ arc: [...rp(e.p[0]), round(e.r), round(e.a0), round(e.a1)] });
    else for (const s of segmentsOf(e)) fixtures.push({ line: [...rp(s[0]), ...rp(s[1])] });
  }
  const bounds = bboxOf([...walls.flatMap((w) => w.poly), ...rooms.flatMap((r) => r.poly)]).map(round);
  const size = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]);
  if (size < 1000 || size > 500000) throw new Error("The drawing is not in millimetres (the home would be smaller than 1 m or larger than 500 m)");
  return { bounds, walls: walls.map((w) => w.poly), windows, doors, rooms, fixtures, codes };
}
