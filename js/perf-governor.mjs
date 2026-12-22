// Perf governor: pure policy that picks how often the game window is read, from measurements the page already has.
// Rule of the owner: readings (buffs, HP, MP, EXP, map) never go under 10 a second; they rise toward 20 when the PC has headroom;
// the overlay and preview run on their own, slower rate (preview 1 a second). The floor is held by shedding work, never by reading less.
//
//   decide(state, input, now)  -> { state, fps, shed, warn, reason }   one decision per evaluation (about once a second)
//   initialState(start)        -> the state to start from
//   summarize(values)          -> { median, p95, max }
//   shedPlan(level)            -> which readers run on which frame (buffs every frame; map and vitals less often)
//   migrateParseSetting(v)     -> the saved setting: 0 = automatic, else 10 to 30; old 1 to 9 becomes automatic
//   ... see tests in perf-governor.test.mjs
export const FLOOR_FPS = 10, CEIL_FPS = 20, HARD_MAX_FPS = 30, PREVIEW_FPS = 1, AUTO = 0, STEP = 2, LOG_MAX = 20;
export const LIMITS = { shareUp: 0.25, shareDown: 0.5, lagUp: 30, lagDown: 80, upAfter: 5, downAfter: 1 };

/** @param {number[]} v */
export function summarize(v) {
  const a = v.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return { median: 0, p95: 0, max: 0 };
  const at = (/** @type {number} */ q) => a[Math.min(a.length - 1, Math.floor(q * a.length))];
  return { median: at(0.5), p95: at(0.95), max: a[a.length - 1] };
}

/** Saved parse setting: 0 (automatic) or a whole number 10..30. Old values 1..9 and junk become automatic. */
export function migrateParseSetting(v) {
  const n = Number(v);
  if (v === null || v === "" || v === undefined || !Number.isFinite(n) || n < FLOOR_FPS) return AUTO;
  return Math.min(HARD_MAX_FPS, Math.round(n));
}

/** Which readers run when: level 0 all every frame; 1 map every 4th frame; 2 map every 10th, vitals every 2nd. Buffs always. */
export function shedPlan(level) {
  const l = Math.max(0, Math.min(2, Math.floor(level) || 0));
  return { buffsEvery: 1, vitalsEvery: l >= 2 ? 2 : 1, mapEvery: l === 0 ? 1 : l === 1 ? 4 : 10 };
}

export const initialState = (/** @type {number} */ start = FLOOR_FPS) => ({ fps: Math.max(FLOOR_FPS, Math.min(CEIL_FPS, start)), shed: 0, good: 0, bad: 0, log: /** @type {string[]} */ ([]) });

/**
 * @param {{ fps: number, shed: number, good: number, bad: number, log: string[] }} st
 * @param {{ procMs?: number, lagMs?: number, pressure?: string | null, hidden?: boolean, saver?: boolean, setting?: number }} inp
 *   procMs: p95 ms to process one frame; lagMs: worst event-loop delay in the window; pressure: PressureObserver state or null;
 *   saver: battery low and not charging; setting: 0 automatic, or a fixed manual rate.
 */
export function decide(st, inp, now = 0) {
  const setting = migrateParseSetting(inp.setting);
  if (setting !== AUTO) return { state: { ...st, fps: setting, good: 0, bad: 0 }, fps: setting, shed: st.shed, warn: inp.hidden ? "hidden" : "", reason: "manual" };
  const share = ((inp.procMs ?? 0) * st.fps) / 1000, lag = inp.lagMs ?? 0, hot = inp.pressure === "serious" || inp.pressure === "critical";
  const bad = share > LIMITS.shareDown || lag > LIMITS.lagDown || hot, good = share < LIMITS.shareUp && lag < LIMITS.lagUp && !hot && !inp.saver;
  let { fps, shed, good: g, bad: b } = st, reason = "steady";
  if (bad) { b++; g = 0; } else if (good) { g++; b = 0; } else { g = 0; b = 0; }
  if (b >= LIMITS.downAfter) {
    if (fps - STEP >= FLOOR_FPS && shed === 0) { fps -= STEP; reason = `lower: share ${share.toFixed(2)}, lag ${Math.round(lag)} ms, pressure ${inp.pressure ?? "n/a"}`; }
    else if (fps > FLOOR_FPS && shed === 0) { fps = FLOOR_FPS; reason = "lower to the 10 floor"; }
    else if (shed < 2) { shed++; reason = `at the 10 floor: skip work (level ${shed})`; }
    else reason = "at the floor and fully shed";
    b = 0;
  } else if (g >= LIMITS.upAfter) {
    if (shed > 0) { shed--; reason = `headroom: restore work (level ${shed})`; }
    else if (fps < CEIL_FPS) { fps = Math.min(CEIL_FPS, fps + STEP); reason = `headroom: up to ${fps}`; }
    g = 0;
  }
  const next = { ...st, fps, shed, good: g, bad: b };
  if (reason !== "steady") next.log = [...st.log, `${now}: ${reason}`].slice(-LOG_MAX);
  return { state: next, fps, shed, warn: inp.hidden ? "hidden" : "", reason };
}

/** A hidden tab throttles timers: say so (the shared window keeps delivering frames; the page must stay visible or in its own window). */
export const hiddenWarning = (/** @type {boolean} */ hidden) => (hidden ? "This tab is in the background: Chrome slows its timers. Keep it visible or in its own window for steady readings." : "");

/** Status line for the UI. */
export function statusLine(m) {
  const f = (/** @type {any} */ n, d = 1) => (Number.isFinite(n) ? Number(n).toFixed(d) : "n/a");
  return `Capture ${f(m.capFps)} fps, read ${f(m.readFps)} fps, ${f(m.procMs)} ms a frame, dropped ${m.dropped ?? 0}, pressure ${m.pressure ?? "n/a"}, ${m.reason ?? "steady"}`;
}
