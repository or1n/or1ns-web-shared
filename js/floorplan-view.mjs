// The floor plan viewer: a plan in 2D, or in 3D with extruded walls that you turn (drag), tilt (drag up and down) and zoom (wheel).
// Keyboard: arrows turn and tilt (2D: move), Shift+arrows move, + and - zoom, T top view, 0 reset. Needs design/components-floorplan.css.
// With onMove(id, x, y) furniture is dragged in 2D, and arrow keys move the picked piece there (10 mm, Shift 100 mm).
//   const viewer = createFloorPlanViewer({ labels, roomText, onRoom: (id) => ..., onFurniture: (id) => ... });
//   html`${viewer.el}`;                       // a real element: it keeps the camera while the page redraws around it
//   viewer.update({ plan, heights, furniture, room, piece });
import { html, svg, draw, sty, nothing } from "./view.mjs";
import { solidsOf, paintOrder, facesOf, projector } from "./floorplan-3d.mjs";
import { boxCorners, isMounted, pieceColor, nudge } from "./floorplan-furniture.mjs";

export const START = { mode: "2d", yaw: -30, pitch: 50, zoom: 1, panX: 0, panY: 0, fixtures: true, low: false };
const LABELS = { flat: "2D", solid: "3D", zoomIn: "Zoom in", zoomOut: "Zoom out", top: "Top view", reset: "Reset view", fixtures: "Fittings", low: "Low walls", view: "Floor plan" };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pts = (list) => list.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join(" ");
const mean = (poly) => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];

/** The camera after a key press, or null when the key is not one of the viewer's. */
export function keyCamera(c, key, shift = false) {
  const step = 400 / c.zoom;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[key]) {
    const [x, y] = arrows[key];
    if (shift || c.mode === "2d") return { ...c, panX: c.panX + x * step, panY: c.panY + y * step };
    return { ...c, yaw: c.yaw + x * 15, pitch: clamp(c.pitch + y * 10, 0, 80) };
  }
  if (key === "+" || key === "=") return { ...c, zoom: clamp(c.zoom * 1.25, 0.4, 8) };
  if (key === "-") return { ...c, zoom: clamp(c.zoom / 1.25, 0.4, 8) };
  if (key === "t" || key === "T") return { ...c, yaw: 0, pitch: 0 };
  if (key === "0" || key === "r" || key === "R") return { ...START, mode: c.mode, fixtures: c.fixtures, low: c.low };
  return null;
}

/** The viewBox: it fits the plan at zoom 1 and does not change size while the 3D view turns. */
export function viewBox(bounds, cam) {
  const [x0, y0, x1, y1] = bounds, pad = 600;
  const side = Math.hypot(x1 - x0, y1 - y0) + pad;
  const w = (cam.mode === "2d" ? x1 - x0 + pad : side) / cam.zoom, h = (cam.mode === "2d" ? y1 - y0 + pad : side * 0.85) / cam.zoom;
  return [cam.panX - w / 2, cam.panY - h / 2 - (cam.mode === "2d" ? 0 : 400 / cam.zoom), w, h];
}

export function createFloorPlanViewer({ labels = {}, roomText = (r) => [r.name, `${r.area} m²`], onRoom = (_id) => {}, onFurniture = (_id) => {}, onMove = null, camera = {} } = {}) {
  const t = { ...LABELS, ...labels };
  let cam = { ...START, ...camera }, data = null, dragged = null, pending = 0, width = 800, height = 600;
  const el = document.createElement("div");
  el.className = "ui-floorplan";
  const set = (next) => { cam = next; if (!pending) pending = requestAnimationFrame(() => { pending = 0; render(); }); };

  function scene() {
    const { plan, heights, furniture = [], room, piece } = data;
    const flat = cam.mode === "2d";
    const [x0, y0, x1, y1] = plan.bounds;
    const project = projector({ yaw: flat ? 0 : cam.yaw, pitch: flat ? 0 : cam.pitch, centre: [(x0 + x1) / 2, (y0 + y1) / 2] });
    const at = (p, z = 0) => project(p[0], p[1], z).slice(0, 2);
    const box = viewBox(plan.bounds, cam);
    const px = Math.max(box[2] / Math.max(300, width), box[3] / Math.max(300, height));   // drawing units per screen pixel (the picture is fitted)
    const line = (cls, a, b) => { const p = at(a), q = at(b); return svg`<line class="ui-floorplan__line ${cls}" x1=${p[0]} y1=${p[1]} x2=${q[0]} y2=${q[1]}></line>`; };
    const floors = plan.rooms.map((r) => svg`<polygon class="ui-floorplan__floor ${r.id === room ? "is-picked" : ""}" data-room=${r.id} points=${pts(r.poly.map((p) => at(p)))}><title>${roomText(r).join(", ")}</title></polygon>`);
    const lines = [];
    if (cam.fixtures) {
      for (const f of plan.fixtures) {
        if (f.line) lines.push(line("", [f.line[0], f.line[1]], [f.line[2], f.line[3]]));
        else {
          const [cx, cy, r, a0 = 0, a1 = 360] = f.circle ?? f.arc;
          const sweep = ((a1 - a0 + 360) % 360) || 360;
          const ring = Array.from({ length: 17 }, (_, i) => { const a = ((a0 + (sweep * i) / 16) * Math.PI) / 180; return at([cx + r * Math.cos(a), cy + r * Math.sin(a)]); });
          lines.push(svg`<polyline class="ui-floorplan__line" points=${pts(ring)}></polyline>`);
        }
      }
    }
    for (const d of plan.doors) {
      if (d.state !== "open") continue;
      const [cx, cy] = d.hinge, a = Math.atan2(d.open[1] - cy, d.open[0] - cx);
      let turn = Math.atan2(d.closed[1] - cy, d.closed[0] - cx) - a;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      lines.push(svg`<polyline class="ui-floorplan__line ui-floorplan__line--swing" points=${pts(Array.from({ length: 13 }, (_, i) => at([cx + d.radius * Math.cos(a + (turn * i) / 12), cy + d.radius * Math.sin(a + (turn * i) / 12)])))}></polyline>`);
    }
    const low = cam.low && !flat ? { wall: 1000, door: 1000, head: 1000, sill: Math.min(heights?.sill ?? 900, 900) } : null;
    const solids = solidsOf(plan, { ...heights, ...low }, furniture);
    let shapes;
    if (flat) {
      shapes = [
        ...solids.filter((s) => s.kind === "wall" && s.z0 === 0 && !/-(sill|head|lintel)$/.test(s.id)).map((s) => svg`<polygon class="ui-floorplan__face ui-floorplan__face--light" points=${pts(s.poly.map((p) => at(p)))}></polygon>`),
        ...plan.windows.flatMap((w) => w.lines.map((l) => line("ui-floorplan__line--window", l[0], l[1]))),
        ...solids.filter((s) => s.kind === "door").map((s) => svg`<polygon class="ui-floorplan__face ui-floorplan__face--door ui-floorplan__face--light" points=${pts(s.poly.map((p) => at(p)))}></polygon>`),
        // Low pieces first, so what stands or hangs higher lies on top.
        ...furniture.map((f) => (f.id === dragged?.id ? { ...f, ...dragged } : f)).sort((a, b) => (a.z ?? 0) - (b.z ?? 0)).map((f) => {
          const corners = boxCorners(f).map((p) => at(p)), c = at([f.x, f.y]);
          const xs = corners.map((p) => p[0]);
          return svg`<polygon class="ui-floorplan__face ui-floorplan__face--furniture ui-floorplan__face--material ui-floorplan__face--light ${isMounted(f) ? "is-mounted" : ""} ${f.id === piece ? "is-picked" : ""}" ${sty(`--c:${pieceColor(f)}`)} data-piece=${f.id} points=${pts(corners)}><title>${f.name}</title></polygon>
            <line class="ui-floorplan__line" x1=${corners[0][0]} y1=${corners[0][1]} x2=${corners[1][0]} y2=${corners[1][1]}></line>
            ${f.id === piece || Math.max(...xs) - Math.min(...xs) > 40 * px ? svg`<text class="ui-floorplan__label ui-floorplan__label--sub" x=${c[0]} y=${c[1]} font-size=${11 * px} dominant-baseline="middle">${f.name}</text>` : nothing}`;
        }),
      ];
    } else {
      shapes = paintOrder(solids, project).map((s) => facesOf(s, project).map((face) => svg`<polygon class="ui-floorplan__face ui-floorplan__face--${s.kind} ${s.color ? "ui-floorplan__face--material" : ""} ui-floorplan__face--${face.tone} ${s.id === piece ? "is-picked" : ""}" ${sty(s.color ? `--c:${s.color}` : "")} data-piece=${s.kind === "furniture" ? s.id : ""} points=${pts(face.points)}></polygon>`));
    }
    const names = plan.rooms.map((r) => {
      const c = at(mean(r.poly)), [main, sub] = roomText(r);
      const xs = r.poly.map((p) => at(p)[0]), room = Math.max(...xs) - Math.min(...xs);
      // A narrow room gets smaller text, so neighbouring labels do not run into each other.
      const size = Math.min(13 * px, room / (Math.max(String(main).length, String(sub ?? "").length, 1) * 0.6));
      return svg`<text class="ui-floorplan__label" x=${c[0]} y=${c[1]} font-size=${size}>${main}</text><text class="ui-floorplan__label ui-floorplan__label--sub" x=${c[0]} y=${c[1] + size * 1.2} font-size=${size * 0.85}>${sub ?? ""}</text>`;
    });
    return html`<svg class="ui-floorplan__svg" viewBox=${box.map(Math.round).join(" ")} preserveAspectRatio="xMidYMid meet" role="img" aria-label=${t.view}>${floors}${lines}${shapes}${names}</svg>`;
  }

  function render() {
    if (!data?.plan) return;
    const button = (label, on, pressed, text = label) => html`<button class="btn btn--sm" type="button" title=${label} aria-label=${label} aria-pressed=${pressed === undefined ? "false" : String(pressed)} @click=${on}>${text}</button>`;
    const key = (k) => set(keyCamera(cam, k) ?? cam);
    draw(html`<div class="ui-floorplan__bar" role="group" aria-label=${t.view}>
        ${button(t.flat, () => set({ ...cam, mode: "2d", panX: 0, panY: 0 }), cam.mode === "2d")}
        ${button(t.solid, () => set({ ...cam, mode: "3d", panX: 0, panY: 0, pitch: cam.pitch || START.pitch }), cam.mode === "3d")}
        ${button(t.zoomIn, () => key("+"), undefined, "+")}
        ${button(t.zoomOut, () => key("-"), undefined, "−")}
        ${button(t.top, () => key("T"))}
        ${button(t.reset, () => key("0"))}
        ${button(t.fixtures, () => set({ ...cam, fixtures: !cam.fixtures }), cam.fixtures)}
        ${cam.mode === "3d" ? button(t.low, () => set({ ...cam, low: !cam.low }), cam.low) : ""}
      </div>
      <div class="ui-floorplan__view" tabindex="0" role="group" aria-label=${t.view} @keydown=${onKey} @pointerdown=${onDown}>${scene()}</div>`, el);
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const picked = onMove && cam.mode === "2d" && data.furniture?.find((f) => f.id === data.piece);
    const to = picked && nudge(picked, e.key, e.shiftKey);
    if (to) { e.preventDefault(); onMove(picked.id, to.x, to.y); return; }
    const next = keyCamera(cam, e.key, e.shiftKey);
    if (next) { e.preventDefault(); set(next); }
  }
  function onDown(e) {
    if (e.button !== 0 && e.button !== 1) return;
    const view = e.currentTarget, hit = e.target.closest?.("[data-room], [data-piece]");
    const sx = e.clientX, sy = e.clientY, from = cam, pan = cam.mode === "2d" || e.shiftKey || e.button === 1;
    const box = viewBox(data.plan.bounds, cam), unit = Math.max(box[2] / Math.max(300, view.clientWidth), box[3] / Math.max(300, view.clientHeight));
    let moved = false;
    const grabbed = onMove && cam.mode === "2d" && e.button === 0 && !e.shiftKey && data.furniture?.find((f) => f.id === hit?.getAttribute("data-piece"));
    view.focus({ preventScroll: true });
    view.setPointerCapture(e.pointerId);
    const move = (m) => {
      const dx = m.clientX - sx, dy = m.clientY - sy;
      moved ||= Math.hypot(dx, dy) > 4;
      if (!moved) return;
      // Screen y points down, plan y up; positions snap to 10 mm.
      if (grabbed) { dragged = { id: grabbed.id, x: Math.round((grabbed.x + dx * unit) / 10) * 10, y: Math.round((grabbed.y - dy * unit) / 10) * 10 }; return set(cam); }
      set(pan ? { ...from, panX: from.panX - dx * unit, panY: from.panY - dy * unit } : { ...from, yaw: from.yaw + dx * 0.4, pitch: clamp(from.pitch - dy * 0.3, 0, 80) });
    };
    const up = (u) => {
      for (const [type, fn] of bound) view.removeEventListener(type, fn);
      const drop = dragged;
      dragged = null;
      if (drop) return u.type === "pointerup" ? onMove(drop.id, drop.x, drop.y) : set(cam);
      if (moved || u.type !== "pointerup" || !hit) return;
      if (hit.getAttribute("data-piece")) onFurniture(hit.getAttribute("data-piece"));
      else if (hit.getAttribute("data-room")) onRoom(hit.getAttribute("data-room"));
    };
    const bound = [["pointermove", move], ["pointerup", up], ["pointercancel", up]];
    for (const [type, fn] of bound) view.addEventListener(type, fn);
  }
  el.addEventListener("wheel", (e) => {
    if (!(/** @type {Element} */ (e.target)).closest(".ui-floorplan__view")) return;
    e.preventDefault();
    set({ ...cam, zoom: clamp(cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.4, 8) });
  }, { passive: false });
  if (globalThis.ResizeObserver) new ResizeObserver(([entry]) => { const { width: w, height: h } = entry.contentRect; if (w && h && (Math.abs(w - width) > 20 || Math.abs(h - height) > 20)) { width = w; height = h; set(cam); } }).observe(el);

  return {
    el,
    camera: () => ({ ...cam }),
    update(next) { data = next; render(); },
  };
}
