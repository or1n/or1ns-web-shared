// Pick one picture tile out of many without a scroll box inside the page: the chosen tile with previous / next buttons, and a panel that
// shows every tile at once. The caller paints each tile's canvas. lit-html; looks: ui-tilepick, ui-pick-grid.
import { html, ref } from "./view.mjs";

/** The id `step` places further round the list (wraps); an unknown id counts as the first. */
export function stepTile(items, chosen, step) {
  const n = items.length; if (!n) return chosen;
  const i = Math.max(0, items.findIndex((t) => t.id === chosen));
  return items[(((i + step) % n) + n) % n].id;
}

/**
 * @param {{ label: string, items: { id: string, name: string, title?: string }[], chosen: string, onPick: (id: string) => void,
 *   paint: (id: string, canvas: HTMLCanvasElement) => void, width: number, height: number, all?: string }} o
 */
export function tilePicker({ label, items, chosen, onPick, paint, width, height, all = "All choices" }) {
  const cur = items.find((t) => t.id === chosen) ?? items[0];
  const tile = (t, pressed, click) => html`<button type="button" class="ui-pick" title=${t.title ?? t.name} aria-pressed=${String(pressed)} @click=${click}><canvas width=${width} height=${height} aria-hidden="true" ${ref((el) => { if (el) paint(t.id, /** @type {HTMLCanvasElement} */ (el)); })}></canvas><span class="ui-pick__name">${t.name}</span></button>`;
  const panel = (el) => /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (el).closest(".ui-tilepick").querySelector(".ui-tilepick__panel"));
  const step = (d) => onPick(stepTile(items, cur.id, d));
  const key = (e) => { const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (d) { e.preventDefault(); step(d); } };
  return html`<div class="ui-tilepick" role="group" aria-label=${label}>
    <div class="ui-tilepick__row" @keydown=${key}><button type="button" class="btn" aria-label="Previous" @click=${() => step(-1)}>‹</button>
      ${cur ? tile(cur, true, (e) => panel(e.currentTarget).showPopover()) : ""}
      <button type="button" class="btn" aria-label="Next" @click=${() => step(1)}>›</button></div>
    <button type="button" class="btn btn--sm" @click=${(e) => panel(e.currentTarget).showPopover()}>${all} (${items.length})</button>
    <div class="ui-tilepick__panel" popover="auto" role="dialog" aria-label=${label}>
      <div class="ui-pick-grid ui-pick-grid--all ui-pick-grid--wide">${items.map((t) => tile(t, t.id === cur?.id, (e) => { panel(e.currentTarget).hidePopover(); onPick(t.id); }))}</div></div></div>`;
}
