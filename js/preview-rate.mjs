// How many pictures a second the PREVIEW needs. Reading is separate (the governor runs the readers at 10 to 20 a second); the preview is only a picture for
// the person, so it follows the headroom: smooth when the pipeline is idle, 1 a second when it is busy, hidden, or the user chose Low. Pure.
//   previewFps({ mode: "auto"|"low"|"smooth", pressure, shed, readMs, readFps, hidden, saver }) -> { fps, why }
export const PREVIEW_MODES = ["auto", "low", "smooth"];
export const PREVIEW_LOW = 1, PREVIEW_SMOOTH = 15;
export function previewFps({ mode = "auto", pressure = null, shed = 0, readMs = null, readFps = 10, hidden = false, saver = false } = {}) {
  if (hidden) return { fps: 0, why: "tab hidden" };
  if (mode === "low") return { fps: PREVIEW_LOW, why: "Low (set by you)" };
  const hot = pressure === "serious" || pressure === "critical" || shed > 0;
  if (mode === "smooth") return hot ? { fps: 5, why: "Smooth, held back: the computer is busy" } : { fps: PREVIEW_SMOOTH, why: "Smooth (set by you)" };
  if (hot) return { fps: PREVIEW_LOW, why: "busy: readers come first" };
  if (saver) return { fps: 2, why: "battery saver" };
  const share = readMs == null ? 0.2 : (readMs * Math.max(1, readFps)) / 1000;   // part of one core the readers use
  if (pressure === "fair") return { fps: 3, why: "headroom is small" };
  if (share < 0.1) return { fps: 12, why: "headroom ok" };
  if (share < 0.25) return { fps: 8, why: "headroom ok" };
  if (share < 0.5) return { fps: 4, why: "headroom is small" };
  return { fps: PREVIEW_LOW, why: "readers need the time" };
}
export const previewLine = (r) => `Preview ${r.fps}/s (${r.why})`;
