// Smooth camera movement for the floor plan viewer: a glide to another view and a turn that slows down after a drag. It asks for
// frames only while something moves. The maths is pure.
const KEYS = ["yaw", "pitch", "zoom", "panX", "panY"];
export const ease = (t) => 1 - (1 - t) ** 3;
const shortest = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** The camera a part `t` (0 to 1) of the way; yaw takes the short way round, everything else that is not a number is the target's. */
export function between(from, to, t) {
  const out = { ...to };
  if (t >= 1 || from.mode !== to.mode) return out;
  for (const k of KEYS) out[k] = from[k] + (k === "yaw" ? shortest(to[k] - from[k]) : to[k] - from[k]) * ease(t);
  return out;
}

/** One frame of a slowing turn, or null when it has stopped. */
export function coastStep(speed, { damping = 0.88, min = 0.15 } = {}) {
  const next = { yaw: speed.yaw * damping, pitch: speed.pitch * damping };
  return Math.hypot(next.yaw, next.pitch) < min ? null : next;
}

const still = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** @param {{ get: () => any, set: (cam: any) => void, ms?: number, reduced?: () => boolean, frame?: (fn: (now: number) => void) => number, cancel?: (id: number) => void }} o */
export function createGlide({ get, set, ms = 320, reduced = still, frame = (fn) => requestAnimationFrame(fn), cancel = (id) => cancelAnimationFrame(id) }) {
  let id = 0;
  const stop = () => { if (id) cancel(id); id = 0; };
  return {
    stop,
    to(target) {
      stop();
      const from = get();
      if (reduced()) return set(target);
      let start = 0;
      const step = (now) => {
        start ||= now;
        const t = Math.min(1, (now - start) / ms);
        set(between(from, target, t));
        id = t < 1 ? frame(step) : 0;
      };
      id = frame(step);
    },
    /** Turns on with this speed (degrees per frame) and slows to a stop. */
    coast(speed) {
      stop();
      if (reduced()) return;
      let now = coastStep(speed);
      const step = () => {
        const cam = get();
        set({ ...cam, yaw: cam.yaw + now.yaw, pitch: Math.max(0, Math.min(80, cam.pitch + now.pitch)) });
        now = coastStep(now);
        id = now ? frame(step) : 0;
      };
      if (now) id = frame(step);
    },
  };
}
