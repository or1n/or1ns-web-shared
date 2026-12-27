// Rooms that are not in the drawing (an attic, a shed): a rectangle with walls and one door in the middle of a side.
// Pure: no DOM. Millimetres, y up. x, y is the inner corner at the lowest x and y; width runs along x, depth along y.
//   const full = withAnnexes(geometry, annexes);   // the drawing plus the added rooms, ready for the viewer

export const ANNEX_WALL = 100;
export const ANNEX_SIDES = ["south", "north", "west", "east"];
export const ANNEX_SIZE = [600, 20000];
export const ANNEX_DOOR = [500, 2000];

const r1 = (v) => Math.round(v);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const annexArea = (a) => Math.round(a.width * a.depth / 1e5) / 10;
/** The door is never wider than its wall less a little frame on both sides. */
export const annexDoorWidth = (a) => Math.min(a.doorWidth, (a.side === "south" || a.side === "north" ? a.width : a.depth) - ANNEX_WALL);

/** Walls, door and room record of one added room. */
export function annexParts(a) {
  const t = ANNEX_WALL, x0 = a.x, y0 = a.y, x1 = a.x + a.width, y1 = a.y + a.depth;
  const along = a.side === "south" || a.side === "north";
  const near = a.side === "south" || a.side === "west";
  const length = along ? a.width : a.depth, door = annexDoorWidth(a);
  const from = (along ? x0 : y0) + (length - door) / 2, to = from + door;
  // The wall the door is in, as the two pieces beside the opening; the other three are whole.
  const at = along ? (near ? [y0 - t, y0] : [y1, y1 + t]) : (near ? [x0 - t, x0] : [x1, x1 + t]);
  const rect = (lo, hi) => (along ? box(lo, at[0], hi, at[1]) : box(at[0], lo, at[1], hi));
  const whole = {
    south: box(x0 - t, y0 - t, x1 + t, y0), north: box(x0 - t, y1, x1 + t, y1 + t),
    west: box(x0 - t, y0, x0, y1), east: box(x1, y0, x1 + t, y1),
  };
  const ends = along ? [x0 - t, x1 + t] : [y0, y1];
  const walls = [...ANNEX_SIDES.filter((s) => s !== a.side).map((s) => whole[s]), rect(ends[0], from), rect(to, ends[1])];
  // Hinge at the start of the opening, on the inner face; the leaf opens into the room.
  const face = near ? at[1] : at[0], into = near ? 1 : -1;
  const point = (u, v) => (along ? [r1(u), r1(v)] : [r1(v), r1(u)]);
  return {
    room: { id: a.id, name: a.name, poly: box(x0, y0, x1, y1), area: annexArea(a), confirmed: a.confirmed ?? false, node: a.node ?? null, added: true },
    walls,
    door: {
      id: a.id.replace("room-", "door-"), hinge: point(from, face), closed: point(to, face), open: point(from, face + into * door), radius: r1(door),
      rect: along ? [r1(from), at[0], r1(to), at[1]] : [at[0], r1(from), at[1], r1(to)],
      between: near ? [null, a.id] : [a.id, null], state: a.doorState ?? "open",
    },
  };
}

/** The drawing with the added rooms in it. The drawing itself is not changed. */
export function withAnnexes(geometry, annexes = []) {
  if (!annexes.length) return geometry;
  const parts = annexes.map(annexParts);
  const xs = [geometry.bounds[0], geometry.bounds[2]], ys = [geometry.bounds[1], geometry.bounds[3]];
  for (const p of parts) for (const [x, y] of p.walls.flat()) { xs.push(x); ys.push(y); }
  return {
    ...geometry,
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    walls: [...geometry.walls, ...parts.flatMap((p) => p.walls)],
    rooms: [...geometry.rooms, ...parts.map((p) => p.room)],
    doors: [...geometry.doors, ...parts.map((p) => p.door)],
  };
}
