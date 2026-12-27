// The bar above the floor plan viewer (floorplan-view.mjs): 2D or 3D, how walls and doors are drawn, what is shown, the camera
// buttons, and one chip per room to look at some rooms only. Draws nothing itself but lit-html; the viewer keeps the state.
import { html } from "./view.mjs";
import { segmented } from "./segmented.mjs";
import { toggleFocus } from "./floorplan-walls.mjs";

export const TOOLBAR_LABELS = {
  flat: "2D", solid: "3D", mode: "View", walls: "Walls", wallsFull: "Full", wallsHalf: "Half", wallsGlass: "See-through", wallsOff: "Off",
  doors: "Doors", doorsShow: "On", doorsGlass: "See-through", doorsOff: "Off", show: "Show", fittings: "Fittings", furniture: "Furniture",
  zoomIn: "Zoom in", zoomOut: "Zoom out", top: "Top view", reset: "Reset view", fullscreen: "Full screen",
  rooms: "Rooms", allRooms: "All rooms", view: "Floor plan",
};

/** @param {{ t: typeof TOOLBAR_LABELS, cam: any, rooms: { id: string, name: string }[], set: (changes: any | ((cam: any) => any)) => void, key: (k: string) => void, fullscreen: () => void }} o */
export function toolbar({ t, cam, rooms, set, key, fullscreen }) {
  const choice = (label, value, pairs, on) => segmented({ label, value, onChange: on, options: pairs.map(([v, text]) => ({ value: v, text, title: `${label}: ${text}` })) });
  const toggle = (text, on, click) => html`<button class="btn btn--sm" type="button" aria-pressed=${String(on)} @click=${click}>${text}</button>`;
  const action = (label, click, text = label) => html`<button class="btn btn--sm" type="button" title=${label} aria-label=${label} @click=${click}>${text}</button>`;
  return html`<div class="ui-floorplan__bar" role="toolbar" aria-label=${t.view}>
      ${choice(t.mode, cam.mode, [["2d", t.flat], ["3d", t.solid]], (mode) => set({ mode, panX: 0, panY: 0, pitch: cam.pitch || 50 }))}
      ${choice(t.walls, cam.walls, [["full", t.wallsFull], ["half", t.wallsHalf], ["glass", t.wallsGlass], ["off", t.wallsOff]], (walls) => set({ walls }))}
      ${choice(t.doors, cam.doors, [["show", t.doorsShow], ["glass", t.doorsGlass], ["off", t.doorsOff]], (doors) => set({ doors }))}
      <div class="ui-segfield"><span class="ui-segfield__label">${t.show}</span><div class="ui-floorplan__group">
        ${toggle(t.furniture, cam.items, () => set({ items: !cam.items }))}${toggle(t.fittings, cam.fixtures, () => set({ fixtures: !cam.fixtures }))}</div></div>
      <div class="ui-floorplan__group ui-floorplan__group--end">${action(t.zoomOut, () => key("-"), "−")}${action(t.zoomIn, () => key("+"), "+")}${action(t.top, () => key("T"))}${action(t.reset, () => key("0"))}${action(t.fullscreen, fullscreen, "⛶")}</div>
    </div>
    <div class="ui-floorplan__rooms" role="group" aria-label=${t.rooms}>
      ${toggle(t.allRooms, !cam.focus.length, () => set({ focus: [], zoom: 1, panX: 0, panY: 0 }))}
      ${rooms.map((r) => toggle(r.name, !cam.focus.length || cam.focus.includes(r.id), () => set((now) => ({ focus: toggleFocus(now.focus, r.id, rooms.map((x) => x.id)), zoom: 1, panX: 0, panY: 0 }))))}
    </div>`;
}
