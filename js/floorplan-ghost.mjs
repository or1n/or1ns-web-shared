// The see-through preview of a piece that is being placed on the floor plan: green where it may stand, red where it lies on
// something, is in a wall or blocks a door.
import { svg } from "./view.mjs";
import { boxCorners } from "./floorplan-furniture.mjs";
import { checkPiece, isLegal } from "./floorplan-checks.mjs";

/** The ghost with numbers for its sizes, or null while a size is not one. */
export function ghostPiece(ghost) {
  if (!ghost) return null;
  const n = Object.fromEntries(["x", "y", "width", "depth", "height", "rotation", "z"].map((k) => [k, Number(ghost[k] ?? 0)]));
  return Object.values(n).every(Number.isFinite) && n.width > 0 && n.depth > 0 ? { ...ghost, ...n, id: "ghost" } : null;
}

export function ghostMarks({ ghost, plan, pieces, doorHeight, at }) {
  const legal = isLegal(checkPiece(ghost, { plan, pieces, doorHeight }));
  const points = boxCorners(ghost).map((p) => at(p, ghost.z)).map((p) => `${Math.round(p[0])},${Math.round(p[1])}`);
  return svg`<g class="ui-floorplan__ghost ${legal ? "is-legal" : "is-clash"}"><polygon points=${points.join(" ")}></polygon><line x1=${points[0].split(",")[0]} y1=${points[0].split(",")[1]} x2=${points[1].split(",")[0]} y2=${points[1].split(",")[1]}></line></g>`;
}
