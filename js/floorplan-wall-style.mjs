// How the floor plan viewer draws walls: solid, see-through or off; how high they are shown in 3D; fill and outline. Pure.
export const WALL_STYLE = { walls: "solid", wallHeight: 0, wallOpacity: 20, wallEdge: "", wallDash: "solid", wallLine: 1 };   // wallHeight in mm, 0: full
export const MIN_SHOWN = 50;
export const DASHES = { solid: "none", dashed: "6 4", dotted: "1 4" };
const clamp = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);

/** A camera (also a saved one from before, with walls "full" or "half") with valid wall settings. */
export function wallStyle(cam = {}) {
  const walls = ["glass", "off", "cut"].includes(cam.walls) ? cam.walls : "solid";
  const height = cam.walls === "half" ? 1000 : clamp(cam.wallHeight, 0, 100000, 0);
  return {
    walls, wallHeight: height ? Math.max(MIN_SHOWN, height) : 0,
    wallOpacity: clamp(cam.wallOpacity, 0, 100, WALL_STYLE.wallOpacity),
    wallEdge: /^#[0-9a-f]{6}$/i.test(cam.wallEdge ?? "") ? cam.wallEdge : "",
    wallDash: Object.hasOwn(DASHES, cam.wallDash) ? cam.wallDash : "solid",
    wallLine: clamp(cam.wallLine, 0.5, 6, 1),
  };
}

/** The heights to build the solids with: lower walls take the doors, lintels and sills down with them. */
export function shownHeights(heights, cam) {
  const h = cam.wallHeight;
  if (!h || cam.mode === "2d") return heights;
  return { ...heights, wall: h, door: Math.min(heights?.door ?? h, h), head: Math.min(heights?.head ?? h, h), sill: Math.min(heights?.sill ?? h, h) };
}

export const CUT_HEIGHT = 100;
/**
 * Cutaway: walls (and their windows) on the viewer's side of the middle drop to a low stub, so the rooms stay visible while turning.
 * @param {any[]} solids @param {number[]} toViewer the floor direction to the viewer @param {number[]} middle
 */
export function cutaway(solids, toViewer, middle, stub = CUT_HEIGHT) {
  const out = [];
  for (const s of solids) {
    if (s.kind === "furniture") { out.push(s); continue; }
    const n = s.poly.length, dx = s.poly.reduce((t, p) => t + p[0], 0) / n - middle[0], dy = s.poly.reduce((t, p) => t + p[1], 0) / n - middle[1];
    if (dx * toViewer[0] + dy * toViewer[1] <= 0) out.push(s);
    else if (s.z0 < stub) out.push({ ...s, z1: Math.min(s.z1, stub) });
  }
  return out;
}

/** CSS variables the wall faces and outlines read. */
export const wallVars = (cam) => [`--fp-wall-opacity:${cam.wallOpacity / 100}`, `--fp-wall-dash:${DASHES[cam.wallDash]}`, `--fp-wall-line:${cam.wallLine}`, ...(cam.wallEdge ? [`--fp-wall-edge:${cam.wallEdge}`] : [])].join(";");
