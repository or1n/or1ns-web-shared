// What the floor plan viewer draws on top of the plan: the clear space around the picked piece and the tape measure, as SVG.
import { svg } from "./view.mjs";
import { clearances, chain, cm } from "./floorplan-measure.mjs";
import { boundsOf } from "./floorplan-layout.mjs";
import { boxCorners, isMounted } from "./floorplan-furniture.mjs";

const label = (at, text, px, cls = "") => svg`<text class="ui-floorplan__label ui-floorplan__dim ${cls}" x=${at[0]} y=${at[1]} font-size=${12 * px} dominant-baseline="middle">${text}</text>`;
function measured(a, b, text, px, cls) {
  return svg`<line class="ui-floorplan__ruler ${cls}" x1=${a[0]} y1=${a[1]} x2=${b[0]} y2=${b[1]}></line>${label([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], text, px)}`;
}

/** Lines with cm labels from the picked piece to walls and neighbours, and its own size. `at` puts a plan point on screen. */
export function clearanceMarks({ piece, pieces, walls, at, px }) {
  const box = boundsOf(boxCorners(piece));
  const obstacles = [...walls.map(boundsOf), ...pieces.filter((f) => f.id !== piece.id && isMounted(f) === isMounted(piece)).map((f) => boundsOf(boxCorners(f)))];
  const size = at([(box[0] + box[2]) / 2, box[1]]);
  return svg`<g class="ui-floorplan__marks">${clearances(box, obstacles).map((c) => measured(at(c.from), at(c.to), cm(c.mm), px, ""))}${label([size[0], size[1] + 14 * px], `${cm(piece.width)} × ${cm(piece.depth)}`, px, "ui-floorplan__dim--size")}</g>`;
}

/** The tape measure: the clicked points, a length on every part and the total at the last point. */
export function tapeMarks({ points, at, px, total }) {
  if (!points.length) return svg``;
  const found = chain(points), screen = points.map((p) => at(p)), last = screen[screen.length - 1];
  return svg`<g class="ui-floorplan__marks">${found.parts.map((p) => measured(at(p.from), at(p.to), cm(p.mm), px, "ui-floorplan__ruler--tape"))}
    ${screen.map((p) => svg`<circle class="ui-floorplan__point" cx=${p[0]} cy=${p[1]} r=${4 * px}></circle>`)}
    ${found.parts.length > 1 ? label([last[0], last[1] - 16 * px], `${total} ${cm(found.total)}`, px, "ui-floorplan__dim--total") : ""}</g>`;
}
