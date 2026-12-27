// A view cube in the corner of the floor plan viewer: it turns with the camera, and a click (or Enter) on a face looks from there.
import { svg, html } from "./view.mjs";
import { projector, facesOf } from "./floorplan-3d.mjs";

export const CUBE_LABELS = { cube: "View cube", cubeTop: "Top", cubeFront: "Front", cubeBack: "Back", cubeLeft: "Left", cubeRight: "Right" };
export const CUBE_VIEWS = { cubeTop: { yaw: 0, pitch: 0 }, cubeFront: { yaw: 0, pitch: 80 }, cubeBack: { yaw: 180, pitch: 80 }, cubeLeft: { yaw: 90, pitch: 80 }, cubeRight: { yaw: -90, pitch: 80 } };
// The sides in the order of the cube's corners below: front (-y), right (+x), back (+y), left (-x).
const SIDES = [["cubeFront", [0, -1]], ["cubeRight", [1, 0]], ["cubeBack", [0, 1]], ["cubeLeft", [-1, 0]]];
const CUBE = { poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]], z0: -1, z1: 1 };

/** The faces seen from this camera: { name, points }, the top last. */
export function cubeFaces(yaw, pitch) {
  const project = projector({ yaw, pitch }), v = project.toViewer;
  const names = SIDES.filter((side) => { const n = /** @type {number[]} */ (side[1]); return n[0] * v[0] + n[1] * v[1] > 1e-6; }).map(([name]) => /** @type {string} */ (name));
  return facesOf(CUBE, project).map((face, i) => ({ name: names[i] ?? "cubeTop", points: face.points }));
}

/** @param {{ t: typeof CUBE_LABELS, cam: { yaw: number, pitch: number }, look: (view: { yaw: number, pitch: number }) => void }} o */
export function viewCube({ t, cam, look }) {
  const go = (name) => look(CUBE_VIEWS[name]);
  const face = ({ name, points }) => {
    const mid = [0, 1].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length);
    return svg`<g class="ui-viewcube__face" tabindex="0" role="button" aria-label=${t[name]} @click=${() => go(name)} @keydown=${(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); go(name); } }}>
      <polygon points=${points.map((p) => p.map((n) => n.toFixed(2)).join(",")).join(" ")}></polygon>
      <text x=${mid[0].toFixed(2)} y=${mid[1].toFixed(2)}>${t[name]}</text><title>${t[name]}</title></g>`;
  };
  return html`<svg class="ui-viewcube" viewBox="-1.9 -1.9 3.8 3.8" role="group" aria-label=${t.cube} @pointerdown=${(e) => e.stopPropagation()}>${cubeFaces(cam.yaw, cam.pitch).map(face)}</svg>`;
}
