// Checks of one piece on a floor plan: does it lie on another piece or in a wall, does it stand in the swing of a door, and does
// it fit through the doors of its room. Pure: no DOM. Millimetres.
import { boxCorners, withDefaults } from "./floorplan-furniture.mjs";

/** Kinds that are built into or onto something else, so lying on it is meant. */
export const BUILT_IN = ["counter", "sink", "tap", "hob", "wall-tiles", "pipes", "duct", "rail", "hood"];
/** How far things may reach into each other before it counts (drawings are not exact). */
export const SLACK = 15;

/** True when two convex polygons reach more than `slack` into each other. */
export function polysOverlap(a, b, slack = SLACK) {
  return [a, b].every((poly) => poly.every((p, i) => {
    const q = poly[(i + 1) % poly.length], x = q[1] - p[1], y = p[0] - q[0], l = Math.hypot(x, y);
    if (!l) return true;
    const span = (pts) => { const d = pts.map((s) => (s[0] * x + s[1] * y) / l); return [Math.min(...d), Math.max(...d)]; };
    const [a0, a1] = span(a), [b0, b1] = span(b);
    return Math.min(a1, b1) - Math.max(a0, b0) > slack;
  }));
}

/** The floor a swinging door leaf passes over: the hinge and the arc from closed to open. */
export function swingPolygon(door, steps = 8) {
  const [cx, cy] = door.hinge, from = Math.atan2(door.closed[1] - cy, door.closed[0] - cx);
  let turn = Math.atan2(door.open[1] - cy, door.open[0] - cx) - from;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  return [[cx, cy], ...Array.from({ length: steps + 1 }, (_, i) => [cx + door.radius * Math.cos(from + (turn * i) / steps), cy + door.radius * Math.sin(from + (turn * i) / steps)])];
}

/** Clear width of a doorway: the long side of its opening, else the leaf. */
export const doorWidth = (door) => (door.rect ? Math.max(door.rect[2] - door.rect[0], door.rect[3] - door.rect[1]) : door.radius);

/** Whether a box can be carried through an opening when it may be tipped: its two smallest sides must pass. */
export function fitsThrough(piece, width, height) {
  const [a, b] = [piece.width, piece.depth, piece.height].map(Number).sort((x, y) => x - y);
  return (a <= width && b <= height) || (a <= height && b <= width);
}

/**
 * @returns {{ pieces: any[], wall: boolean, doors: any[], narrow: any[], fits: boolean }} pieces it lies on, whether it is in a
 * wall, doors whose swing it blocks, doorways of its room it cannot pass, and false for `fits` when none of them lets it in.
 */
export function checkPiece(piece, { plan, pieces = [], doorHeight = 2300, ignore = BUILT_IN }) {
  const p = withDefaults(piece), poly = boxCorners(p), top = p.z + Number(p.height);
  const meets = (o) => p.z < o.z + Number(o.height) - SLACK && o.z < top - SLACK;
  const lies = ignore.includes(p.kind) ? [] : pieces.map(withDefaults).filter((o) => o.id !== p.id && !ignore.includes(o.kind) && meets(o) && polysOverlap(poly, boxCorners(o)));
  const wall = !ignore.includes(p.kind) && plan.walls.some((w) => polysOverlap(poly, w, 30));
  const doors = plan.doors.filter((d) => d.state !== "removed" && p.z < doorHeight && polysOverlap(poly, swingPolygon(d)));
  const own = plan.doors.filter((d) => d.between?.includes(p.room));
  const narrow = own.filter((d) => !fitsThrough(p, doorWidth(d), doorHeight));
  return { pieces: lies, wall, doors, narrow, fits: !own.length || narrow.length < own.length };
}

/** A spot is fine when the piece lies on nothing, is in no wall and leaves the doors free. */
export const isLegal = (found) => !found.pieces.length && !found.wall && !found.doors.length;
