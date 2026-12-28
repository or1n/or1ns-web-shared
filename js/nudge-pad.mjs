// Move something a step at a time: four arrow buttons (Shift, or the arrow keys on the pad: Shift = 10 steps), the offset in words and a
// reset. Replaces two signed number boxes. lit-html; looks: ui-nudge.
import { html } from "./view.mjs";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The new offset after an arrow key, or null for another key. */
export function nudged(x, y, key, far, min, max) {
  const d = STEPS[key]; if (!d) return null;
  const k = far ? 10 : 1;
  return [clamp(x + d[0] * k, min, max), clamp(y + d[1] * k, min, max)];
}
/** "3 right, 2 up", or "in its own place" at 0, 0. */
export function offsetWords(x, y) {
  const parts = [x ? `${Math.abs(x)} ${x > 0 ? "right" : "left"}` : "", y ? `${Math.abs(y)} ${y > 0 ? "down" : "up"}` : ""].filter(Boolean);
  return parts.length ? parts.join(", ") : "in its own place";
}
/** @param {{ label: string, x: number, y: number, onChange: (x: number, y: number) => void, unit?: string, min?: number, max?: number }} o */
export function nudgePad({ label, x, y, onChange, unit = "px", min = -200, max = 200 }) {
  const go = (key, far) => { const n = nudged(x, y, key, far, min, max); if (n) onChange(n[0], n[1]); return !!n; };
  const btn = (key, name, mark) => html`<button type="button" class="btn btn--sm" title=${`Move ${name} (Shift: 10)`} aria-label=${`Move ${name}`} @click=${(e) => go(key, e.shiftKey)}>${mark}</button>`;
  return html`<div class="ui-nudge" role="group" aria-label=${label} @keydown=${(e) => { if (go(e.key, e.shiftKey)) e.preventDefault(); }}>
    <span class="ui-nudge__label">${label}</span>${btn("ArrowLeft", "left", "←")}${btn("ArrowUp", "up", "↑")}${btn("ArrowDown", "down", "↓")}${btn("ArrowRight", "right", "→")}
    <output class="ui-nudge__value">${offsetWords(x, y)}${x || y ? ` (${unit})` : ""}</output>
    <button type="button" class="btn btn--sm" ?disabled=${!x && !y} @click=${() => onChange(0, 0)}>Reset</button></div>`;
}
