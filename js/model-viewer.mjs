// The viewer of a model-3d model: turn (drag, arrow keys, view cube), zoom (wheel, buttons), move (Shift + drag), parts on and off,
// exploded view, build steps and moving scenes with play. CSS: design/components-model3d.css and components-floorplan.css (view cube).
//   const viewer = modelViewer(hostElement, model, { labels, lang });  viewer.destroy();
// Frames are drawn only when something changed; with reduced motion, play jumps from step to step instead of gliding.
import { html, draw, nothing, ref, createRef, sty } from "./view.mjs";
import { poseAt, renderModel, captionAt, textOf } from "./model-3d.mjs";
import { viewCube, CUBE_LABELS } from "./floorplan-cube.mjs";

export const VIEWER_LABELS = {
  ...CUBE_LABELS,
  view: "3D view. Drag or use the arrow keys to turn, plus and minus to zoom, Shift and drag to move.", model: "Model", build: "Build steps",
  explode: "Exploded", zoomIn: "Zoom in", zoomOut: "Zoom out", reset: "Reset view", play: "Play", pause: "Pause", previous: "Previous step",
  next: "Next step", time: "Time", parts: "Parts", all: "All", none: "None", step: "Step {n} of {total}",
};
const HOME = { yaw: -35, pitch: 62, zoom: 1, panX: 0, panY: 0 };
const STEP_MS = 1400;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");

/** @param {HTMLElement} host @param {any} model @param {{ labels?: Partial<typeof VIEWER_LABELS>, lang?: string }} [options] */
export function modelViewer(host, model, { labels = {}, lang = "en" } = {}) {
  const t = { ...VIEWER_LABELS, ...labels }, say = (v) => textOf(v, lang);
  const steps = model.steps ?? [], scenes = model.scenes ?? [];
  // a model may name the side it is best seen from: model.view = { yaw, pitch, zoom }
  const home = { ...HOME, ...model.view };
  const S = { cam: { ...home }, hidden: new Set(), explode: 0, step: null, progress: 1, scene: null, time: 0, playing: false, highlight: null };
  const canvas = createRef();
  // one row per group, or per part that has none
  const groups = [...model.parts.reduce((m, p) => {
    const key = p.group || p.id, row = m.get(key) ?? { key, name: say(model.groups?.[p.group] ?? p.name), color: p.color, count: 0, first: p.id };
    row.count++;
    return m.set(key, row);
  }, new Map()).values()];
  let frame = 0, anim = 0, last = 0, dead = false;

  function paint() {
    frame = 0;
    const el = /** @type {HTMLCanvasElement | undefined} */ (canvas.value);
    if (!el || dead) return;
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.min(1600, Math.round(el.clientWidth * ratio)), height = Math.round(width * (el.clientHeight / (el.clientWidth || 1)));
    if (!width || !height) return;
    if (el.width !== width || el.height !== height) { el.width = width; el.height = height; }
    const k = el.width / (el.clientWidth || 1);
    const { data } = renderModel(poseAt(model, S), { ...S.cam, panX: S.cam.panX * k, panY: S.cam.panY * k }, { model, width, height, highlight: S.highlight });
    el.getContext("2d")?.putImageData(new ImageData(data, width, height), 0, 0);
  }
  const repaint = () => { frame ||= requestAnimationFrame(paint); };
  const update = () => { if (!dead) { draw(view(), host); repaint(); } };

  function stop() { S.playing = false; cancelAnimationFrame(anim); anim = 0; }
  function tick(now) {
    const gone = last ? Math.min(100, now - last) : 0;
    last = now;
    const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (S.scene !== null) {
      const scene = scenes[S.scene];
      S.time = Math.min(scene.duration, S.time + (still ? (gone ? gone / 1000 : 0) : gone / 1000));
      if (S.time >= scene.duration) stop();
    } else if (S.step !== null) {
      S.progress += gone / STEP_MS;
      if (S.progress >= 1.6) {
        if (S.step >= steps.length - 1) { S.progress = 1; stop(); } else { S.step++; S.progress = still ? 1 : 0; }
      }
    }
    update();
    if (S.playing) anim = requestAnimationFrame(tick);
  }
  function play() {
    if (S.playing) { stop(); return update(); }
    if (S.scene !== null && S.time >= scenes[S.scene].duration) S.time = 0;
    if (S.step !== null) { if (S.step >= steps.length - 1) S.step = 0; S.progress = 0; }
    S.playing = true; last = 0; anim = requestAnimationFrame(tick); update();
  }
  const mode = (name, index = 0) => {
    stop();
    S.step = name === "build" ? 0 : null; S.progress = 1;
    S.scene = name === "scene" ? index : null; S.time = 0;
    update();
  };
  const goStep = (n) => { stop(); S.step = clamp(n, 0, steps.length - 1); S.progress = 1; update(); };
  const turn = (dyaw, dpitch) => { S.cam = { ...S.cam, yaw: S.cam.yaw + dyaw, pitch: clamp(S.cam.pitch + dpitch, 0, 90) }; update(); };
  const zoom = (factor) => { S.cam = { ...S.cam, zoom: clamp(S.cam.zoom * factor, 0.3, 12) }; repaint(); };

  function down(e) {
    const el = e.currentTarget, pan = e.shiftKey || e.button !== 0;
    let x = e.clientX, y = e.clientY;
    el.setPointerCapture(e.pointerId);
    const move = (m) => {
      const dx = m.clientX - x, dy = m.clientY - y;
      x = m.clientX; y = m.clientY;
      if (pan) { S.cam = { ...S.cam, panX: S.cam.panX + dx, panY: S.cam.panY + dy }; repaint(); } else turn(dx * 0.4, -dy * 0.4);
    };
    const up = () => { for (const [type, fn] of bound) el.removeEventListener(type, fn); };
    const bound = [["pointermove", move], ["pointerup", up], ["pointercancel", up]];
    for (const [type, fn] of bound) el.addEventListener(type, fn);
  }
  function key(e) {
    const moves = { ArrowLeft: () => turn(-10, 0), ArrowRight: () => turn(10, 0), ArrowUp: () => turn(0, -10), ArrowDown: () => turn(0, 10), "+": () => zoom(1.2), "=": () => zoom(1.2), "-": () => zoom(1 / 1.2), 0: () => { S.cam = { ...home }; update(); } };
    const fn = moves[e.key];
    if (fn) { e.preventDefault(); fn(); }
  }
  const toggle = (rows, on) => { for (const r of rows) { if (on) S.hidden.delete(r); else S.hidden.add(r); } update(); };
  const button = (label, onClick, pressed) => html`<button class="btn btn--sm" type="button" aria-pressed=${pressed === undefined ? nothing : String(pressed)} @click=${onClick}>${label}</button>`;

  function timeline() {
    if (S.step !== null) {
      const step = steps[S.step];
      return html`<div class="ui-model3d__bar" role="group" aria-label=${t.build}>
          ${button(t.previous, () => goStep(S.step - 1))}${button(S.playing ? t.pause : t.play, play)}${button(t.next, () => goStep(S.step + 1))}
          <input class="ui-model3d__time" type="range" min="0" max=${steps.length - 1} step="1" .value=${String(S.step)} aria-label=${t.build} @input=${(e) => goStep(Number(e.target.value))}>
          <span class="small muted">${fill(t.step, { n: S.step + 1, total: steps.length })}</span></div>
        <div class="ui-model3d__caption" aria-live="polite"><strong>${S.step + 1}. ${say(step.title)}</strong>${step.note ? html`<p>${say(step.note)}</p>` : nothing}</div>`;
    }
    if (S.scene !== null) {
      const scene = scenes[S.scene];
      return html`<div class="ui-model3d__bar">${button(S.playing ? t.pause : t.play, play)}
          <input class="ui-model3d__time" type="range" min="0" max=${scene.duration} step="0.05" .value=${String(S.time)} aria-label=${t.time} @input=${(e) => { stop(); S.time = Number(e.target.value); update(); }}>
          <span class="small muted">${S.time.toFixed(1)} / ${scene.duration} s</span></div>
        <div class="ui-model3d__caption" aria-live="polite">${say(captionAt(scene, S.time))}</div>`;
    }
    return nothing;
  }
  function view() {
    return html`<div class="ui-model3d">
      <div class="ui-model3d__bar" role="group">
        ${button(t.model, () => mode("model"), S.step === null && S.scene === null)}
        ${steps.length ? button(t.build, () => mode("build"), S.step !== null) : nothing}
        ${scenes.map((s, i) => button(say(s.title), () => mode("scene", i), S.scene === i))}
        <span class="ui-model3d__grow"></span>
        <label class="ui-model3d__slide small">${t.explode}<input type="range" min="0" max="1" step="0.02" .value=${String(S.explode)} @input=${(e) => { S.explode = Number(e.target.value); repaint(); }}></label>
        ${button(t.zoomIn, () => zoom(1.25))}${button(t.zoomOut, () => zoom(0.8))}${button(t.reset, () => { S.cam = { ...home }; S.explode = 0; update(); })}
      </div>
      <div class="ui-model3d__body">
        <div class="ui-model3d__stage">
          <canvas class="ui-model3d__canvas" ${ref(canvas)} tabindex="0" role="img" aria-label=${t.view} @pointerdown=${down} @keydown=${key}
            @wheel=${(e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); }} @contextmenu=${(e) => e.preventDefault()}></canvas>
          ${viewCube({ t, cam: S.cam, look: (v) => { S.cam = { ...S.cam, ...v }; update(); } })}
        </div>
        <fieldset class="ui-model3d__parts"><legend>${t.parts}</legend>
          <div class="ui-model3d__bar">${button(t.all, () => toggle(groups.map((g) => g.key), true))}${button(t.none, () => toggle(groups.map((g) => g.key), false))}</div>
          ${groups.map((g) => html`<label class="ui-model3d__part" @pointerenter=${() => { if (g.count === 1) { S.highlight = g.first; repaint(); } }} @pointerleave=${() => { S.highlight = null; repaint(); }}>
            <input type="checkbox" .checked=${!S.hidden.has(g.key)} @change=${(e) => toggle([g.key], e.target.checked)}>
            <span class="ui-model3d__dot" ${sty(`--dot:${g.color}`)}></span><span>${g.name}${g.count > 1 ? ` × ${g.count}` : ""}</span></label>`)}
        </fieldset>
      </div>
      ${timeline()}
    </div>`;
  }

  update();
  const resize = globalThis.ResizeObserver ? new ResizeObserver(repaint) : null;
  if (canvas.value) resize?.observe(canvas.value);
  return {
    destroy() { dead = true; stop(); cancelAnimationFrame(frame); resize?.disconnect(); },
    state: S,
  };
}
