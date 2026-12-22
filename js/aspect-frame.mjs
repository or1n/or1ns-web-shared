// A preview frame with a locked real aspect ratio (the game window, 16:9 when unknown): one scale factor k = frameWidth / referenceWidth for everything inside,
// so a preview is never squeezed on one axis. Plus the playback model for effect previews: Play start, Play finish, Loop, Slow; prefers-reduced-motion
// plays nothing (a still end frame). Pure maths and a pure clock here; `mountAspectFrame` adds the DOM (ResizeObserver, requestAnimationFrame).
/** Largest box of the given aspect inside (availW, availH): { w, h }. Unknown or bad input falls back to 16:9. */
export function fitAspect(availW, availH, aspect = 16 / 9) {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9, W = Math.max(0, availW), H = Math.max(0, availH);
  const w = Math.min(W, H * a); return { w, h: w / a };
}
/** The one factor from reference px (the game window) to frame px. */
export const scaleFactor = (frameW, refW) => (refW > 0 ? frameW / refW : 1);
/** Playback state: mode "idle" | "start" | "finish" | "loop"; t = seconds into the current run. `durations` = { start, main, finish } in seconds. */
export const initialPlay = () => ({ mode: "idle", t: 0, slow: false, reduced: false });
export function playStart(p, mode) { return p.reduced ? { ...p, mode: "idle", t: 0 } : { ...p, mode, t: 0 }; }
export const setSlow = (p, slow) => ({ ...p, slow: !!slow });
/** Advance by dt seconds of real time (slow = quarter speed). Returns the new state and the animation phase { phase: "start"|"main"|"finish"|"idle", at: seconds into it }. */
export function tick(p, dt, durations) {
  if (p.mode === "idle") return { play: p, phase: "idle", at: 0 };
  const d = { start: durations.start || 0, main: durations.main || 0, finish: durations.finish || 0 }, k = p.slow ? 0.25 : 1;
  const t = p.t + Math.max(0, dt) * k;
  if (p.mode === "start") return t >= d.start ? { play: { ...p, mode: "idle", t: 0 }, phase: "idle", at: 0 } : { play: { ...p, t }, phase: "start", at: t };
  if (p.mode === "finish") return t >= d.finish ? { play: { ...p, mode: "idle", t: 0 }, phase: "idle", at: 0 } : { play: { ...p, t }, phase: "finish", at: t };
  const cycle = d.start + d.main + d.finish || 1, u = t % cycle;
  return { play: { ...p, t }, ...(u < d.start ? { phase: "start", at: u } : u < d.start + d.main ? { phase: "main", at: u - d.start } : { phase: "finish", at: u - d.start - d.main }) };
}
/** @param {HTMLElement} host an empty element; the frame is created inside it.
 * @param {{ aspect?: () => number, refWidth?: () => number, durations?: () => {start:number,main:number,finish:number}, onFrame?: (f: { frame: HTMLElement, ctx: { w:number, h:number, k:number }, phase: string, at: number, playing: boolean }) => void, label?: string, reducedMotion?: boolean, lockHost?: boolean }} o  reducedMotion overrides the OS setting (tests)
 * @returns {{ frame: HTMLElement, play: (mode: "start"|"finish"|"loop"|"idle") => void, slow: (on: boolean) => void, state: () => any, destroy: () => void }} */
export function mountAspectFrame(host, o = {}) {
  const frame = document.createElement("div"); frame.className = "ui-aspect-frame"; frame.setAttribute("role", "img"); if (o.label) frame.setAttribute("aria-label", o.label);
  host.append(frame);
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let p = { ...initialPlay(), reduced: o.reducedMotion ?? mq.matches }, raf = 0, last = 0, size = { w: 0, h: 0, k: 1 };
  const refW = () => o.refWidth?.() || 1920;
  const layout = () => {
    if (o.lockHost !== false) host.style.aspectRatio = String(o.aspect?.() || 16 / 9);   // the host is as tall as the frame needs: never a 1 px host
    const r = host.getBoundingClientRect(), f = fitAspect(r.width, r.height || r.width / (o.aspect?.() || 16 / 9), o.aspect?.());
    frame.style.inlineSize = f.w + "px"; frame.style.blockSize = f.h + "px"; frame.style.setProperty("--k", String(scaleFactor(f.w, refW())));
    size = { w: f.w, h: f.h, k: scaleFactor(f.w, refW()) }; emit("idle", 0);
  };
  const emit = (phase, at) => o.onFrame?.({ frame, ctx: size, phase, at, playing: p.mode !== "idle" });
  const loop = (now) => { const dt = last ? (now - last) / 1000 : 0; last = now; const r = tick(p, dt, o.durations?.() || { start: 0.4, main: 1.2, finish: 0.4 }); p = r.play; emit(r.phase, r.at); raf = p.mode === "idle" ? 0 : requestAnimationFrame(loop); if (!raf) last = 0; };
  const ro = new ResizeObserver(layout); ro.observe(host);
  const onMq = () => { p = { ...p, reduced: o.reducedMotion ?? mq.matches }; }; mq.addEventListener?.("change", onMq);
  layout();
  return {
    frame,
    play(mode) { p = playStart(p, mode); if (p.mode === "idle") { emit(mode === "start" ? "main" : "idle", 0); return; } if (!raf) raf = requestAnimationFrame(loop); },
    slow(on) { p = setSlow(p, on); },
    state: () => p,
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); mq.removeEventListener?.("change", onMq); frame.remove(); },
  };
}
