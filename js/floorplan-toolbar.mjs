// The bar above the floor plan viewer (floorplan-view.mjs): 2D or 3D, how walls and doors are drawn, what is shown, the camera
// buttons, and one chip per room to look at some rooms only. Draws nothing itself but lit-html; the viewer keeps the state.
import { html, ref } from "./view.mjs";
import { segmented } from "./segmented.mjs";
import { numberField } from "./number-field.mjs";
import { swatchField } from "./swatch-field.mjs";
import { MIN_SHOWN } from "./floorplan-wall-style.mjs";
import { toggleFocus } from "./floorplan-walls.mjs";

export const TOOLBAR_LABELS = {
  flat: "2D", solid: "3D", mode: "View", walls: "Walls", wallsSolid: "Solid", wallsCut: "Cutaway", wallsGlass: "See-through", wallsOff: "Off",
  wallStyle: "Wall style", wallShown: "Height in 3D", wallOpacity: "Opacity", outline: "Outline colour", outlineAuto: "Automatic", outlineStyle: "Outline style", lineSolid: "Line", lineDashed: "Dashed", lineDotted: "Dotted", outlineWidth: "Outline width",
  doors: "Doors", doorsShow: "On", doorsGlass: "See-through", doorsOff: "Off", show: "Show", fittings: "Fittings", furniture: "Furniture",
  zoomIn: "Zoom in", zoomOut: "Zoom out", top: "Top view", reset: "Reset view", fullscreen: "Full screen",
  rooms: "Rooms", allRooms: "All rooms", view: "Floor plan",
  front: "Front view", iso: "Corner view", home: "Home view", saveHome: "Save as home view", zoomSelected: "Zoom to selection (F)",
  dims: "Sizes", anyColour: "Any other colour", slider: "slider", measure: "Measure (M)", total: "Total", openDoors: "Open all doors", showAll: "Show all pieces",
};

/** @param {{ views: any, measuring: boolean, selected: boolean, t: typeof TOOLBAR_LABELS, cam: any, rooms: { id: string, name: string }[], fullHeight: number, set: (changes: any | ((cam: any) => any)) => void, key: (k: string) => void, fullscreen: () => void }} o */
export function toolbar({ t, cam, rooms, fullHeight, set, key, fullscreen, views, measuring, selected }) {
  const choice = (label, value, pairs, on) => segmented({ label, value, onChange: on, options: pairs.map(([v, text]) => ({ value: v, text, title: `${label}: ${text}` })) });
  const toggle = (text, on, click) => html`<button class="btn btn--sm" type="button" aria-pressed=${String(on)} @click=${click}>${text}</button>`;
  const action = (label, click, text = label) => html`<button class="btn btn--sm" type="button" title=${label} aria-label=${label} @click=${click}>${text}</button>`;
  return html`<div class="ui-floorplan__bar" role="toolbar" aria-label=${t.view}>
      ${choice(t.mode, cam.mode, [["2d", t.flat], ["3d", t.solid]], (mode) => set({ mode, panX: 0, panY: 0, pitch: cam.pitch || 50 }))}
      ${choice(t.walls, cam.walls, [["solid", t.wallsSolid], ["cut", t.wallsCut], ["glass", t.wallsGlass], ["off", t.wallsOff]], (walls) => set({ walls }))}
      ${cam.walls === "off" ? "" : wallPanel(t, cam, fullHeight, set, choice)}
      ${choice(t.doors, cam.doors, [["show", t.doorsShow], ["glass", t.doorsGlass], ["off", t.doorsOff]], (doors) => set({ doors }))}
      <div class="ui-floorplan__group">${toggle(t.openDoors, cam.openDoors, () => set({ openDoors: !cam.openDoors }))}</div>
      <div class="ui-segfield"><span class="ui-segfield__label">${t.show}</span><div class="ui-floorplan__group">
        ${toggle(t.furniture, cam.items, () => set({ items: !cam.items }))}${toggle(t.fittings, cam.fixtures, () => set({ fixtures: !cam.fixtures }))}
        ${toggle(t.dims, cam.dims, () => set({ dims: !cam.dims }))}</div></div>
      <div class="ui-floorplan__group">${toggle(t.measure, measuring, views.measure)}
        ${cam.hidden?.length || cam.only ? action(t.showAll, views.showAll) : ""}</div>
      <div class="ui-floorplan__group ui-floorplan__group--end">${action(t.zoomOut, () => key("-"), "−")}${action(t.zoomIn, () => key("+"), "+")}${action(t.top, () => views.preset("top"))}${action(t.front, () => views.preset("front"))}${action(t.iso, () => views.preset("iso"))}
        ${action(t.home, views.home)}${action(t.saveHome, views.saveHome)}${selected ? action(t.zoomSelected, views.zoomSelected) : ""}${action(t.reset, () => key("0"))}${action(t.fullscreen, fullscreen, "⛶")}</div>
    </div>
    <div class="ui-floorplan__rooms" role="group" aria-label=${t.rooms}>
      ${toggle(t.allRooms, !cam.focus.length, () => set({ focus: [], zoom: 1, panX: 0, panY: 0 }))}
      ${rooms.map((r) => toggle(r.name, !cam.focus.length || cam.focus.includes(r.id), () => set((now) => ({ focus: toggleFocus(now.focus, r.id, rooms.map((x) => x.id)), zoom: 1, panX: 0, panY: 0 }))))}
    </div>`;
}

const COLOURS = ["#1f2933", "#f8fafc", "#2563eb", "#dc2626", "#16a34a", "#d97706"];
const watched = new WeakSet();
/** Escape or a press elsewhere closes the folded panel; focus goes back to its button. */
function lightDismiss(el) {
  if (!el || watched.has(el)) return;
  watched.add(el);
  const away = (e) => { if (!el.isConnected) return document.removeEventListener("pointerdown", away, true); if (el.open && !el.contains(e.target)) el.open = false; };
  document.addEventListener("pointerdown", away, true);
  el.addEventListener("keydown", (e) => { if (e.key === "Escape" && el.open) { e.stopPropagation(); el.open = false; el.querySelector("summary")?.focus(); } });
}
/** Wall height, fill and outline, folded away until asked for. */
function wallPanel(t, cam, fullHeight, set, choice) {
  const full = Math.round(fullHeight / 10), shown = cam.wallHeight ? Math.min(full, Math.round(cam.wallHeight / 10)) : full;
  return html`<details class="ui-floorplan__style" ${ref(lightDismiss)}><summary class="btn btn--sm">${t.wallStyle}</summary><div class="ui-floorplan__panel">
    ${numberField({ label: t.wallShown, sliderLabel: `${t.wallShown} ${t.slider}`, value: shown, min: MIN_SHOWN / 10, max: full, step: 5, unit: "cm", id: "fp-wall-height", onChange: (v) => set({ wallHeight: v >= full ? 0 : v * 10 }) })}
    ${cam.walls === "glass" ? numberField({ label: t.wallOpacity, sliderLabel: `${t.wallOpacity} ${t.slider}`, value: cam.wallOpacity, min: 0, max: 100, step: 5, unit: "%", id: "fp-wall-opacity", onChange: (wallOpacity) => set({ wallOpacity }) }) : ""}
    ${swatchField({ ownLabel: t.anyColour, label: t.outline, value: cam.wallEdge, swatches: [["", t.outlineAuto], ...COLOURS.map((c) => /** @type {[string, string]} */ ([c, c]))], onChange: (wallEdge) => set({ wallEdge }) })}
    ${choice(t.outlineStyle, cam.wallDash, [["solid", t.lineSolid], ["dashed", t.lineDashed], ["dotted", t.lineDotted]], (wallDash) => set({ wallDash }))}
    ${numberField({ label: t.outlineWidth, sliderLabel: `${t.outlineWidth} ${t.slider}`, value: cam.wallLine, min: 0.5, max: 6, step: 0.5, unit: "px", id: "fp-wall-line", onChange: (wallLine) => set({ wallLine }) })}
  </div></details>`;
}
