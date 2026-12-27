// The floor plan viewer: a plan in 2D, or in 3D with extruded walls that you turn (drag), tilt (drag up and down) and zoom (wheel,
// towards the pointer; a drag keeps the wheel even outside the picture). Shift, middle or right drag moves the 3D view.
// Walls can be solid, see-through or off, shown as low as 5 cm, with their own fill and outline; doors on, see-through or off; the room chips show some rooms and leave the rest as a dashed outline.
// Keyboard: arrows turn and tilt (2D: move), Shift+arrows move, + and - zoom, T top view, 0 reset. Needs design/components-floorplan.css.
// The picked piece shows its clearances and, with onAction(action, id), a bar (turn, duplicate, delete, info, hide, only this);
// M measures, F zooms to the piece, Delete and Escape act on it. With onMove(id, x, y) furniture is dragged in 2D (it snaps to walls and pieces; hold Alt to place freely), and arrow keys
// move the picked piece there (10 mm, Shift 100 mm). A ghost piece (update({ ghost })) is placed with onPlace(x, y). In 3D a view cube turns
// the plan, the camera glides to views and a turn slows down after a drag; pan and zoom only move the viewBox until they settle. Labels never lie on each other. viewer.show([x, y]) centres a point in 2D.
//   const viewer = createFloorPlanViewer({ labels, roomText, onRoom: (id) => ..., onFurniture: (id) => ... });
//   html`${viewer.el}`;                       // a real element: it keeps the camera while the page redraws around it
//   viewer.update({ plan, heights, furniture, room, piece });
// Options: camera (start values of START, e.g. { mode: "3d" }) and onCamera(camera) after every change, to remember the view.
import { html, svg, draw, sty, nothing } from "./view.mjs";
import { solidsOf, paintOrder, facesOf, projector, HEIGHTS } from "./floorplan-3d.mjs";
import { boxCorners, isMounted, pieceColor, nudge, withDefaults } from "./floorplan-furniture.mjs";
import { weld, touchesRooms } from "./floorplan-walls.mjs";
import { WALL_STYLE, wallStyle, shownHeights, wallVars, cutaway } from "./floorplan-wall-style.mjs";
import { toolbar, TOOLBAR_LABELS } from "./floorplan-toolbar.mjs";
import { placeLabels, snapShift, boundsOf, oneNamePerSpot } from "./floorplan-layout.mjs";
import { snapPoint, edgesOf } from "./floorplan-measure.mjs";
import { clearanceMarks, tapeMarks } from "./floorplan-overlay.mjs";
import { selectBar, selectKey, placeBar, SELECT_LABELS } from "./floorplan-selectbar.mjs";
import { PRESETS, preset, saveHome, goHome, zoomToPiece, visiblePieces, hidePiece, isolatePiece, showAll, openedPlan, onlyReframes } from "./floorplan-camera.mjs";
import { createGlide } from "./floorplan-glide.mjs";
import { viewCube, CUBE_LABELS } from "./floorplan-cube.mjs";
import { ghostPiece, ghostMarks } from "./floorplan-ghost.mjs";
import { checkPiece, polysOverlap } from "./floorplan-checks.mjs";

export const START = { mode: "2d", yaw: -30, pitch: 50, zoom: 1, panX: 0, panY: 0, fixtures: true, items: true, ...WALL_STYLE, doors: "show", focus: [], dims: true, openDoors: false, hidden: [], only: null, home: null };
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
  if (key === "Escape") return c.focus?.length ? { ...c, focus: [], zoom: 1, panX: 0, panY: 0 } : null;
  if (key === "+" || key === "=") return { ...c, zoom: clamp(c.zoom * 1.25, 0.4, 8) };
  if (key === "-") return { ...c, zoom: clamp(c.zoom / 1.25, 0.4, 8) };
  if (key === "t" || key === "T") return { ...c, yaw: 0, pitch: 0 };
  if (key === "0" || key === "r" || key === "R") return { ...START, mode: c.mode, fixtures: c.fixtures, items: c.items, ...wallStyle(c), doors: c.doors, focus: c.focus, dims: c.dims, openDoors: c.openDoors, hidden: c.hidden, only: c.only, home: c.home };
  return null;
}

/** The viewBox: it fits the plan at zoom 1 and does not change size while the 3D view turns. */
export function viewBox(bounds, cam) {
  const [x0, y0, x1, y1] = bounds, pad = 600;
  const side = Math.hypot(x1 - x0, y1 - y0) + pad;
  const w = (cam.mode === "2d" ? x1 - x0 + pad : side) / cam.zoom, h = (cam.mode === "2d" ? y1 - y0 + pad : side * 0.85) / cam.zoom;
  return [cam.panX - w / 2, cam.panY - h / 2 - (cam.mode === "2d" ? 0 : 400 / cam.zoom), w, h];
}

export function createFloorPlanViewer({ labels = {}, roomText = (r) => [r.name, `${r.area} m²`], pieceText = (f) => f.name, onRoom = (_id) => {}, onFurniture = (_id) => {}, onMove = null, onAction = null, onPlace = null, camera = {}, onCamera = (_camera) => {} } = {}) {
  const t = { ...TOOLBAR_LABELS, ...SELECT_LABELS, ...CUBE_LABELS, ...labels };
  let cam = { ...START, ...camera, ...wallStyle(camera) }, moving = false, data = null, dragged = null, pending = 0, width = 800, height = 600;
  let tape = { on: false, points: [] };
  const el = document.createElement("div");
  el.className = "ui-floorplan";
  let drawn = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let settle;
  const set = (next) => { cam = next; if (!pending) pending = requestAnimationFrame(() => { pending = 0; if (!reframe()) render(); onCamera({ ...cam }); }); };
  const glide = createGlide({ get: () => cam, set });
  /** When only pan or zoom changed, moves the viewBox and leaves the shapes; text sizes follow once the zoom rests. */
  function reframe() {
    const pic = el.querySelector("svg.ui-floorplan__svg");
    if (!drawn || !pic || !onlyReframes(drawn, cam)) return false;
    pic.setAttribute("viewBox", viewBox(focused(data.plan).bounds, cam).map(Math.round).join(" "));
    if (data.piece) placeBar(el.querySelector(".ui-floorplan__stage"), data.piece);
    clearTimeout(settle);
    if (cam.zoom !== drawn.zoom) settle = setTimeout(render, 150);
    return true;
  }

  /** The rooms looked at (all when none is chosen) and the area the camera fits. */
  function focused(plan) {
    const rooms = plan.rooms.filter((r) => cam.focus.includes(r.id));
    if (!rooms.length) return { rooms: plan.rooms, some: false, bounds: plan.bounds };
    const b = boundsOf(rooms.flatMap((r) => r.poly));
    return { rooms, some: true, bounds: b };
  }

  function scene() {
    const { heights, furniture = [], room, piece } = data;
    const plan = openedPlan(data.plan, cam);
    const flat = cam.mode === "2d";
    const view = focused(plan);
    const near = (points) => !view.some || touchesRooms(points, view.rooms);
    const [x0, y0, x1, y1] = view.bounds;
    const project = projector({ yaw: flat ? 0 : cam.yaw, pitch: flat ? 0 : cam.pitch, centre: [(x0 + x1) / 2, (y0 + y1) / 2] });
    const at = (p, z = 0) => project(p[0], p[1], z).slice(0, 2);
    const box = viewBox(view.bounds, cam);
    const px = Math.max(box[2] / Math.max(300, width), box[3] / Math.max(300, height));   // drawing units per screen pixel (the picture is fitted)
    const line = (cls, a, b) => { const p = at(a), q = at(b); return svg`<line class="ui-floorplan__line ${cls}" x1=${p[0]} y1=${p[1]} x2=${q[0]} y2=${q[1]}></line>`; };
    const off = (r) => view.some && !cam.focus.includes(r.id);
    const floors = plan.rooms.map((r) => svg`<polygon class="ui-floorplan__floor ${off(r) ? "is-off" : ""} ${r.id === room ? "is-picked" : ""}" data-room=${r.id} points=${pts(r.poly.map((p) => at(p)))}><title>${roomText(r).join(", ")}</title></polygon>`);
    const lines = [];
    if (cam.fixtures) {
      for (const f of plan.fixtures) {
        if (f.line) { if (near([[f.line[0], f.line[1]], [f.line[2], f.line[3]]])) lines.push(line("", [f.line[0], f.line[1]], [f.line[2], f.line[3]])); }
        else {
          const [cx, cy, r, a0 = 0, a1 = 360] = f.circle ?? f.arc;
          if (!near([[cx, cy]])) continue;
          const sweep = ((a1 - a0 + 360) % 360) || 360;
          const ring = Array.from({ length: 17 }, (_, i) => { const a = ((a0 + (sweep * i) / 16) * Math.PI) / 180; return at([cx + r * Math.cos(a), cy + r * Math.sin(a)]); });
          lines.push(svg`<polyline class="ui-floorplan__line" points=${pts(ring)}></polyline>`);
        }
      }
    }
    const doors = cam.doors === "off" ? [] : plan.doors.filter((d) => near([d.hinge, d.closed]));
    const ghost = ghostPiece(data.ghost);
    const chosen = ghost ?? furniture.find((f) => f.id === piece);
    const found = chosen ? checkPiece(chosen, { plan, pieces: furniture, doorHeight: heights?.door }) : null;
    const blocked = new Set(found?.doors.map((d) => d.id));
    for (const d of doors) {
      if (d.state === "removed") continue;
      const [cx, cy] = d.hinge, a = Math.atan2(d.open[1] - cy, d.open[0] - cx);
      let turn = Math.atan2(d.closed[1] - cy, d.closed[0] - cx) - a;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      lines.push(svg`<polyline class="ui-floorplan__line ui-floorplan__line--swing ${d.state === "closed" ? "is-closed" : ""} ${blocked.has(d.id) ? "is-clash" : ""}" points=${pts(Array.from({ length: 13 }, (_, i) => at([cx + d.radius * Math.cos(a + (turn * i) / 12), cy + d.radius * Math.sin(a + (turn * i) / 12)])))}></polyline>`);
    }
    const inFocus = (f) => !view.some || cam.focus.includes(f.room);
    const shown = cam.items ? visiblePieces(cam, furniture.filter(inFocus)) : [];
    const rough = moving && !flat;
    const boxes = rough ? shown.map((f) => { const p = withDefaults(f); return { poly: boxCorners(p), z0: p.z, z1: p.z + p.height, kind: "furniture", id: p.id, color: pieceColor(p) }; }) : [];
    let solids = [...solidsOf(plan, shownHeights(heights, cam), rough ? [] : shown), ...boxes].filter((s) => {
      if (s.kind === "furniture") return true;
      if (s.kind === "door") return cam.doors !== "off" && near(s.poly);
      return cam.walls !== "off" && near(s.poly);
    });
    // Seen from above only what stands on the floor is a wall; lintels, sills and window heads would hide the openings.
    if (flat) solids = solids.filter((s) => s.kind !== "wall" || (s.z0 === 0 && !/-(sill|head|lintel)$/.test(s.id)));
    if (cam.walls === "cut" && !flat) solids = cutaway(solids, project.toViewer, [(x0 + x1) / 2, (y0 + y1) / 2]);
    solids = weld(solids);
    const glass = (kind) => (kind === "door" ? cam.doors === "glass" : kind === "wall" && cam.walls === "glass");
    const faces = (s) => facesOf(s, project).map((face) => svg`<polygon class="ui-floorplan__face ui-floorplan__face--${s.kind} ${s.sides ? "ui-floorplan__face--welded" : ""} ${glass(s.kind) ? "is-ghost" : ""} ${s.color ? "ui-floorplan__face--material" : ""} ui-floorplan__face--${face.tone} ${s.id === piece ? "is-picked" : ""}" ${sty(s.color ? `--c:${s.color}` : "")} data-piece=${s.kind === "furniture" ? s.id : ""} points=${pts(face.points)}></polygon>
      ${face.edges?.length ? svg`<path class="ui-floorplan__edge ui-floorplan__edge--${s.kind}" d=${face.edges.map(([a, b]) => `M${Math.round(a[0])},${Math.round(a[1])}L${Math.round(b[0])},${Math.round(b[1])}`).join("")}></path>` : nothing}`);
    let shapes;
    const moved = shown.map((f) => (f.id === dragged?.id ? { ...f, ...dragged } : f));
    if (flat) {
      shapes = [
        ...solids.filter((s) => s.kind === "wall").map(faces),
        ...(cam.walls === "off" ? [] : plan.windows.filter((w) => near(w.lines[0] ?? [])).flatMap((w) => w.lines.map((l) => line("ui-floorplan__line--window", l[0], l[1])))),
        ...solids.filter((s) => s.kind === "door").map(faces),
        // Low pieces first, so what stands or hangs higher lies on top.
        ...[...moved].sort((a, b) => (a.z ?? 0) - (b.z ?? 0)).map((f) => {
          const corners = boxCorners(f).map((p) => at(p));
          return svg`<polygon class="ui-floorplan__face ui-floorplan__face--furniture ui-floorplan__face--material ui-floorplan__face--light ${isMounted(f) ? "is-mounted" : ""} ${f.id === piece ? "is-picked" : ""} ${f.id === piece && found && (found.wall || found.pieces.length || found.doors.length) ? "is-clash" : ""}" ${sty(`--c:${pieceColor(f)}`)} data-piece=${f.id} tabindex="0" role="button" aria-label=${pieceText(f)} points=${pts(corners)}><title>${pieceText(f)}</title></polygon>
            <line class="ui-floorplan__line" x1=${corners[0][0]} y1=${corners[0][1]} x2=${corners[1][0]} y2=${corners[1][1]}></line>`;
        }),
      ];
    } else shapes = paintOrder(solids, project).map(faces);
    const rooms = plan.rooms.map((r) => {
      const c = at(mean(r.poly)), [main, sub] = off(r) ? [roomText(r)[0], ""] : roomText(r);
      const xs = r.poly.map((p) => at(p)[0]), room = Math.max(...xs) - Math.min(...xs);
      // A narrow room gets smaller text, so neighbouring labels do not run into each other.
      const size = Math.min(13 * px, room / (Math.max(String(main).length, String(sub ?? "").length, 1) * 0.6));
      return { id: r.id, c, main, sub, size, off: off(r), w: Math.max(String(main).length, String(sub ?? "").length) * size * 0.6, h: size * 2.3 };
    });
    // Piece names only in 2D: the room names come first, then the picked piece, then the largest pieces with room for a name.
    const tags = !flat ? [] : moved.map((f) => {
      const text = String(pieceText(f)), xs = boxCorners(f).map((p) => at(p)[0]), w = text.length * 11 * px * 0.56;
      return { id: f.id, text, c: at([f.x, f.y]), w, h: 14 * px, poly: boxCorners(f), fits: Math.max(...xs) - Math.min(...xs) > Math.min(w, 40 * px), area: f.width * f.depth };
    });
    const one = oneNamePerSpot(tags.map((t) => ({ id: t.id, poly: t.poly, area: t.area, force: t.id === piece })), (a, b) => polysOverlap(a, b, 50));
    const spots = placeLabels([
      ...rooms.map((r) => ({ id: r.id, x: r.c[0], y: r.c[1] + r.size * 0.3, w: r.w, h: r.h, priority: 2e12, force: true })),
      ...tags.filter((t) => one.has(t.id) && (t.fits || t.id === piece)).map((t) => ({ id: t.id, x: t.c[0], y: t.c[1], w: t.w, h: t.h, priority: t.area, force: t.id === piece })),
    ]);
    const names = [
      ...tags.filter((t) => spots.has(t.id)).map((t) => svg`<text class="ui-floorplan__label ui-floorplan__label--sub" x=${spots.get(t.id)[0]} y=${spots.get(t.id)[1]} font-size=${11 * px} dominant-baseline="middle">${t.text}</text>`),
      ...rooms.map((r) => svg`<text class="ui-floorplan__label ${r.off ? "is-off" : ""}" x=${r.c[0]} y=${r.c[1]} font-size=${r.size}>${r.main}</text><text class="ui-floorplan__label ui-floorplan__label--sub" x=${r.c[0]} y=${r.c[1] + r.size * 1.2} font-size=${r.size * 0.85}>${r.sub ?? ""}</text>`),
    ];
    const picked = cam.dims && !tape.on ? moved.find((f) => f.id === piece) : null;
    const marks = [
      picked ? clearanceMarks({ piece: picked, pieces: moved, walls: plan.walls, at, px }) : nothing,
      ghost ? ghostMarks({ ghost, plan, pieces: furniture, doorHeight: heights?.door, at }) : nothing,
      tape.on && flat ? tapeMarks({ points: tape.points, at, px, total: t.total }) : nothing,
    ];
    return html`<svg class="ui-floorplan__svg" ${sty(wallVars(cam))} viewBox=${box.map(Math.round).join(" ")} preserveAspectRatio="xMidYMid meet" role="img" aria-label=${t.view}>${floors}${lines}${shapes}${names}${marks}</svg>`;
  }

  const keys = (k) => set(keyCamera(cam, k) ?? cam);
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.());
  const measure = () => {
    tape = { on: !tape.on, points: [] };
    set(tape.on && cam.mode !== "2d" ? { ...cam, mode: "2d", zoom: 1, panX: 0, panY: 0 } : cam);
  };
  // Keys and buttons act only on a piece that is drawn.
  const pickedPiece = () => (cam.items ? visiblePieces(cam, data?.furniture ?? []).find((f) => f.id === data.piece) : undefined);
  const zoomSelected = () => { const f = pickedPiece(); if (f) glide.to(zoomToPiece(cam, f, focused(data.plan).bounds)); };
  const look = (view) => glide.to({ ...cam, ...view, mode: "3d", zoom: 1, panX: 0, panY: 0 });
  const views = { preset: (name) => (PRESETS[name] ? glide.to(preset(cam, name)) : undefined), home: () => glide.to(goHome(cam)), saveHome: () => set(saveHome(cam)), zoomSelected, showAll: () => set(showAll(cam)), measure };
  function act(action) {
    const id = data.piece;
    if (action === "hide") { set(hidePiece(cam, id)); onAction("deselect", id); }
    else if (action === "only") set(isolatePiece(cam, id));
    else onAction(action, id);
  }
  function render() {
    if (!data?.plan) return;
    if (tape.on && cam.mode !== "2d") tape = { on: false, points: [] };
    clearTimeout(settle);
    drawn = { ...cam };
    const piece = onAction && !tape.on ? pickedPiece() : null;
    draw(html`${toolbar({ t, cam, fullHeight: data.heights?.wall ?? HEIGHTS.wall, rooms: data.plan.rooms.map((r) => ({ id: r.id, name: roomText(r)[0] })), set: (changes) => set({ ...cam, ...(typeof changes === "function" ? changes(cam) : changes) }), key: keys, fullscreen, views, measuring: tape.on, selected: !!pickedPiece() })}
      <div class="ui-floorplan__stage" @keydown=${onKey}>
        <div class="ui-floorplan__view ${tape.on ? "is-measuring" : ""}" tabindex="0" role="group" aria-label=${t.view} @pointerdown=${onDown} @contextmenu=${(e) => e.preventDefault()}>${scene()}</div>
        ${cam.mode === "3d" ? viewCube({ t, cam, look }) : nothing}
        ${piece ? selectBar({ t, name: pieceText(piece), only: cam.only === piece.id, act }) : nothing}
      </div>`, el);
    el.querySelector("svg.ui-floorplan__svg")?.setAttribute("viewBox", viewBox(focused(data.plan).bounds, cam).map(Math.round).join(" "));
    if (piece) placeBar(el.querySelector(".ui-floorplan__stage"), piece.id);
  }

  /** Zooms so that the point under the pointer stays where it is. */
  function zoomAt(e) {
    const zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.4, 8);
    const pic = el.querySelector("svg.ui-floorplan__svg"), m = /** @type {SVGSVGElement | null} */ (pic)?.getScreenCTM?.();
    if (!m || !data?.plan) return set({ ...cam, zoom });
    const k = cam.zoom / zoom;
    // Outside the picture the nearest edge is the point, so a drag that left it still zooms sensibly.
    const r = pic.getBoundingClientRect();
    const x = (clamp(e.clientX, r.left, r.right) - m.e) / m.a, y = (clamp(e.clientY, r.top, r.bottom) - m.f) / m.d;
    set({ ...cam, zoom, panX: x - (x - cam.panX) * k, panY: y - (y - cam.panY) * k });
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tape.on && (e.key === "Escape" || e.key === "Backspace")) {
      e.preventDefault();
      tape = e.key === "Backspace" ? { on: true, points: tape.points.slice(0, -1) } : { on: false, points: [] };
      return set(cam);
    }
    glide.stop();
    const on = e.target.getAttribute?.("data-piece");
    if (on && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return onFurniture(on); }
    if (data.ghost && onPlace) {
      const step = nudge(data.ghost, e.key, e.shiftKey);
      if (step) { e.preventDefault(); return onPlace(step.x, step.y); }
      if (e.key === "Escape" && onAction) { e.preventDefault(); return onAction("deselect", null); }
    }
    if (e.key === "m" || e.key === "M") { e.preventDefault(); return measure(); }
    if ((e.key === "f" || e.key === "F") && pickedPiece()) { e.preventDefault(); return zoomSelected(); }
    const picked = pickedPiece();
    const action = onAction && picked && selectKey(e.key);
    if (action) { e.preventDefault(); return onAction(action, picked.id); }
    const to = onMove && picked && cam.mode === "2d" && nudge(picked, e.key, e.shiftKey);
    if (to) { e.preventDefault(); onMove(picked.id, to.x, to.y); return; }
    const next = keyCamera(cam, e.key, e.shiftKey);
    if (next) { e.preventDefault(); set(next); }
  }
  function onDown(e) {
    if (e.button > 2) return;
    // No text selection, page drag or middle-button page scrolling while the pointer is held.
    e.preventDefault();
    const view = e.currentTarget, hit = e.target.closest?.("[data-room], [data-piece]");
    const sx = e.clientX, sy = e.clientY, from = cam, pan = cam.mode === "2d" || e.shiftKey || e.button !== 0;
    const box = viewBox(focused(data.plan).bounds, cam), unit = Math.max(box[2] / Math.max(300, view.clientWidth), box[3] / Math.max(300, view.clientHeight));
    glide.stop();
    let moved = false, speed = { yaw: 0, pitch: 0 }, last = [sx, sy, performance.now()];
    const placing = onPlace && data.ghost && !tape.on && cam.mode === "2d" && e.button === 0 && !e.shiftKey;
    const grabbed = onMove && !tape.on && cam.mode === "2d" && e.button === 0 && !e.shiftKey && data.furniture?.find((f) => f.id === hit?.getAttribute("data-piece"));
    const obstacles = grabbed ? [...data.plan.walls.map(boundsOf), ...data.furniture.filter((f) => f.id !== grabbed.id && isMounted(f) === isMounted(grabbed)).map((f) => boundsOf(boxCorners(f)))] : [];
    view.focus({ preventScroll: true });
    view.setPointerCapture(e.pointerId);
    const move = (m) => {
      const dx = m.clientX - sx, dy = m.clientY - sy;
      moved ||= Math.hypot(dx, dy) > 4;
      if (!moved) return;
      if (placing) return place(m);
      speed = { yaw: (m.clientX - last[0]) * 0.4, pitch: -(m.clientY - last[1]) * 0.3 };
      last = [m.clientX, m.clientY, performance.now()];
      // Screen y points down, plan y up; positions snap to 10 mm.
      if (grabbed) {
        const to = { ...grabbed, x: grabbed.x + dx * unit, y: grabbed.y - dy * unit };
        const [sx0, sy0] = m.altKey ? [0, 0] : snapShift(boundsOf(boxCorners(to)), obstacles);
        const round = (v, snapped) => (snapped ? Math.round(v + snapped) : Math.round(v / 10) * 10);
        dragged = { id: grabbed.id, x: round(to.x, sx0), y: round(to.y, sy0) };
        return set(cam);
      }
      moving = true;
      set(pan ? { ...from, panX: from.panX - dx * unit, panY: from.panY - dy * unit } : { ...from, yaw: from.yaw + dx * 0.4, pitch: clamp(from.pitch - dy * 0.3, 0, 80) });
    };
    // While the button is held the wheel belongs to the viewer, also outside it: the page must not scroll.
    const wheel = (w) => { w.preventDefault(); w.stopPropagation(); zoomAt(w); };
    window.addEventListener("wheel", wheel, { passive: false, capture: true });
    const up = (u) => {
      window.removeEventListener("wheel", wheel, { capture: true });
      for (const [type, fn] of bound) view.removeEventListener(type, fn);
      const drop = dragged;
      dragged = null;
      if (moving) {
        moving = false; set(cam);
        if (!pan && u.type === "pointerup" && performance.now() - last[2] < 80) glide.coast(speed);
      }
      if (drop) return u.type === "pointerup" ? onMove(drop.id, drop.x, drop.y) : set(cam);
      if (moved || u.type !== "pointerup") return;
      if (placing) return place(u);
      if (tape.on) return u.button === 0 ? addPoint(u) : undefined;
      if (!hit) return;
      if (hit.getAttribute("data-piece")) onFurniture(hit.getAttribute("data-piece"));
      else if (hit.getAttribute("data-room")) onRoom(hit.getAttribute("data-room"));
    };
    const bound = [["pointermove", move], ["pointerup", up], ["pointercancel", up], ["lostpointercapture", up]];
    for (const [type, fn] of bound) view.addEventListener(type, fn);
  }
  /** The plan point under the pointer (2D). */
  function pointAt(e) {
    const m = /** @type {SVGSVGElement | null} */ (el.querySelector("svg.ui-floorplan__svg"))?.getScreenCTM?.();
    if (!m) return null;
    const [x0, y0, x1, y1] = focused(data.plan).bounds;
    return { at: [(e.clientX - m.e) / m.a + (x0 + x1) / 2, (y0 + y1) / 2 - (e.clientY - m.f) / m.d], unit: 1 / m.a };
  }
  /** Puts the ghost under the pointer; it sticks to walls and pieces unless Alt is held. */
  function place(e) {
    const p = pointAt(e), ghost = ghostPiece(data.ghost);
    if (!p || !ghost) return;
    const to = { ...ghost, x: p.at[0], y: p.at[1] };
    const obstacles = [...data.plan.walls.map(boundsOf), ...(data.furniture ?? []).filter((f) => isMounted(f) === isMounted(to)).map((f) => boundsOf(boxCorners(f)))];
    const [dx, dy] = e.altKey ? [0, 0] : snapShift(boundsOf(boxCorners(to)), obstacles);
    onPlace(dx ? Math.round(to.x + dx) : Math.round(to.x / 10) * 10, dy ? Math.round(to.y + dy) : Math.round(to.y / 10) * 10);
  }
  /** A click while measuring: the point under the pointer, stuck to a corner or edge near it. */
  function addPoint(e) {
    const p = pointAt(e);
    if (!p) return;
    const solid = [...data.plan.walls, ...(cam.items ? visiblePieces(cam, data.furniture ?? []).map(boxCorners) : [])];
    tape = { on: true, points: [...tape.points, snapPoint(p.at, edgesOf(solid), 12 * p.unit).point].slice(-30) };
    set(cam);
  }
  el.addEventListener("wheel", (e) => {
    if (!(/** @type {Element} */ (e.target)).closest(".ui-floorplan__view")) return;
    e.preventDefault();
    glide.stop();
    zoomAt(e);
  }, { passive: false });
  el.addEventListener("dblclick", (e) => {
    const id = /** @type {Element} */ (e.target).closest("[data-room]")?.getAttribute("data-room");
    if (id) set({ ...cam, focus: [id], zoom: 1, panX: 0, panY: 0 });
  });
  if (globalThis.ResizeObserver) new ResizeObserver(([entry]) => { const { width: w, height: h } = entry.contentRect; if (w && h && (Math.abs(w - width) > 20 || Math.abs(h - height) > 20)) { width = w; height = h; set(cam); } }).observe(el);

  return {
    el,
    camera: () => ({ ...cam }),
    show([x, y], zoom = 2) {
      if (!data?.plan) return;
      const [x0, y0, x1, y1] = data.plan.bounds;
      if (cam.mode === "2d") return glide.to({ ...cam, focus: [], zoom, panX: x - (x0 + x1) / 2, panY: (y0 + y1) / 2 - y });
      const [panX, panY] = projector({ yaw: cam.yaw, pitch: cam.pitch, centre: [(x0 + x1) / 2, (y0 + y1) / 2] })(x, y, 0);
      glide.to({ ...cam, focus: [], zoom, panX, panY: panY + 400 / zoom });
    },
    update(next) { data = next; render(); },
  };
}
