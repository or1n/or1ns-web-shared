// A 3x3 anchor picker: top / middle / bottom x left / centre / right. Radio-style (one choice), keyboard: arrow keys move the choice, Home/End jump. lit-html; looks: ui-anchor-grid.
import { html } from "./view.mjs";
import { ANCHORS, anchorName } from "./anchor-box.mjs";

const NAME = (a) => a === "center" ? "Centre" : a.replace("-", " ").replace(/^./, (c) => c.toUpperCase()).replace("Middle", "Middle");
/** Next anchor for an arrow key (stays inside the grid). */
export function moveFocus(anchor, key) {
  const i = Math.max(0, ANCHORS.indexOf(anchorName(anchor))); let c = i % 3, r = Math.floor(i / 3);
  if (key === "ArrowLeft") c = Math.max(0, c - 1); else if (key === "ArrowRight") c = Math.min(2, c + 1);
  else if (key === "ArrowUp") r = Math.max(0, r - 1); else if (key === "ArrowDown") r = Math.min(2, r + 1);
  else if (key === "Home") { c = 0; r = 0; } else if (key === "End") { c = 2; r = 2; } else return anchor;
  return ANCHORS[r * 3 + c];
}
/** @param {{ value: string, onChange: (a: string) => void, label?: string }} o */
export function anchorGrid({ value, onChange, label = "Anchor" }) {
  const cur = anchorName(value);
  const key = (e) => { const n = moveFocus(cur, e.key); if (n !== cur) { e.preventDefault(); onChange(n); queueMicrotask(() => e.currentTarget.parentElement?.querySelector('[aria-checked="true"]')?.focus()); } };
  return html`<div class="ui-anchor-grid" role="radiogroup" aria-label=${label}>${ANCHORS.map((a) => html`<button type="button" role="radio" aria-checked=${a === cur ? "true" : "false"} tabindex=${a === cur ? 0 : -1}
    title=${NAME(a)} aria-label=${NAME(a)} @click=${() => onChange(a)} @keydown=${key}></button>`)}</div>`;
}
