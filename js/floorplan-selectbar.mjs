// The bar that floats on the picked piece of the floor plan viewer (turn, duplicate, delete, info, hide, only this) and the
// keys that go with it. The viewer passes what was chosen to its onAction; hide and only-this stay in the viewer.
import { html, nothing } from "./view.mjs";

export const SELECT_LABELS = { selected: "Selected piece", turnLeft: "Turn left 90°", turnRight: "Turn right 90°", duplicate: "Duplicate", remove: "Delete", info: "Info", hide: "Hide", only: "Only this" };

/** The action a key means while a piece is picked, or null. */
export const selectKey = (key) => (key === "Delete" ? "delete" : key === "Escape" ? "deselect" : null);

/** @param {{ t: typeof SELECT_LABELS, name: string, only: boolean, act: (action: string) => void }} o */
export function selectBar({ t, name, only, act }) {
  const button = (action, label, text = label, pressed = null) => html`<button class="btn btn--sm" type="button" title=${label} aria-label=${label} aria-pressed=${pressed === null ? nothing : String(pressed)} @click=${() => act(action)}>${text}</button>`;
  return html`<div class="ui-floorplan__select" role="toolbar" aria-label="${t.selected}: ${name}" @pointerdown=${(e) => e.stopPropagation()}>
    ${button("rotate-left", t.turnLeft, "↺")}${button("rotate-right", t.turnRight, "↻")}${button("duplicate", t.duplicate)}${button("info", t.info)}
    ${button("hide", t.hide)}${button("only", t.only, t.only, only)}${button("delete", t.remove)}</div>`;
}

/** Puts the bar centred just above the drawn shapes of the piece, inside the stage. */
export function placeBar(stage, id) {
  const bar = stage?.querySelector(".ui-floorplan__select");
  if (!bar) return;
  const shapes = [...stage.querySelectorAll("polygon[data-piece]")].filter((n) => n.getAttribute("data-piece") === id);
  const rects = shapes.map((n) => n.getBoundingClientRect()), box = stage.getBoundingClientRect();
  if (!rects.length) { bar.style.left = "8px"; bar.style.top = "8px"; return; }
  const x = (Math.min(...rects.map((r) => r.left)) + Math.max(...rects.map((r) => r.right))) / 2 - box.left;
  const top = Math.min(...rects.map((r) => r.top)) - box.top, bottom = Math.max(...rects.map((r) => r.bottom)) - box.top;
  const w = bar.offsetWidth, h = bar.offsetHeight;
  bar.style.left = `${Math.max(4, Math.min(box.width - w - 4, x - w / 2))}px`;
  // Above the piece, or under it when there is no room above.
  bar.style.top = `${Math.max(4, Math.min(box.height - h - 4, top - h - 24 >= 4 ? top - h - 24 : bottom + 24))}px`;
}
