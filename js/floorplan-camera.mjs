// Camera and visibility choices of the floor plan viewer: preset views, a saved home view, zoom to a piece, all doors open,
// and hiding or isolating pieces. View only: nothing here changes the plan. Pure.
import { boundsOf } from "./floorplan-layout.mjs";
import { boxCorners } from "./floorplan-furniture.mjs";
import { projector } from "./floorplan-3d.mjs";

/** Whether going from the drawn camera to this one only pans or zooms, so the picture can stay. Nothing changed is not that. */
export function onlyReframes(drawn, cam) {
  const moved = Object.keys(cam).filter((k) => cam[k] !== drawn[k]);
  return moved.length > 0 && moved.every((k) => k === "panX" || k === "panY" || k === "zoom");
}

export const PRESETS = { top: { mode: "3d", yaw: 0, pitch: 0 }, front: { mode: "3d", yaw: 0, pitch: 80 }, iso: { mode: "3d", yaw: -45, pitch: 55 } };
const HOME = ["mode", "yaw", "pitch", "zoom", "panX", "panY"];

/** The camera of a preset: the whole plan, seen from there. */
export const preset = (cam, name) => (PRESETS[name] ? { ...cam, ...PRESETS[name], zoom: 1, panX: 0, panY: 0 } : cam);
export const saveHome = (cam) => ({ ...cam, home: Object.fromEntries(HOME.map((k) => [k, cam[k]])) });
/** Back to the saved view; without one, the whole plan as it is turned now. */
export function goHome(cam) {
  const home = cam.home;
  if (!home || !HOME.every((k) => k === "mode" || Number.isFinite(home[k]))) return { ...cam, zoom: 1, panX: 0, panY: 0 };
  return { ...cam, ...Object.fromEntries(HOME.map((k) => [k, home[k]])) };
}

/** A camera that centres the piece and fills about half of the picture with it. `bounds` is what the camera fits at zoom 1. */
export function zoomToPiece(cam, piece, bounds) {
  const [x0, y0, x1, y1] = bounds, [a, b, c, d] = boundsOf(boxCorners(piece));
  const zoom = Math.max(1, Math.min(8, (Math.max(x1 - x0, y1 - y0) / Math.max(c - a, d - b, 500)) / 2));
  if (cam.mode === "2d") return { ...cam, zoom, panX: piece.x - (x0 + x1) / 2, panY: (y0 + y1) / 2 - piece.y };
  const [panX, panY] = projector({ yaw: cam.yaw, pitch: cam.pitch, centre: [(x0 + x1) / 2, (y0 + y1) / 2] })(piece.x, piece.y, (piece.z ?? 0) + (piece.height ?? 0) / 2);
  return { ...cam, zoom, panX, panY: panY + 400 / zoom };
}

/** The pieces to draw: only the isolated one (while it exists), else all but the hidden ones. */
export function visiblePieces(cam, pieces) {
  const only = pieces.filter((f) => f.id === cam.only);
  return only.length ? only : pieces.filter((f) => !cam.hidden?.includes(f.id));
}
export const hidePiece = (cam, id) => ({ ...cam, hidden: [...new Set([...(cam.hidden ?? []), id])], only: cam.only === id ? null : cam.only });
export const isolatePiece = (cam, id) => ({ ...cam, only: cam.only === id ? null : id, hidden: (cam.hidden ?? []).filter((h) => h !== id) });
export const showAll = (cam) => ({ ...cam, hidden: [], only: null });

/** The plan with every door that is there standing open, for looking only. */
export const openedPlan = (plan, cam) => (cam.openDoors ? { ...plan, doors: plan.doors.map((d) => (d.state === "closed" ? { ...d, state: "open" } : d)) } : plan);
