// Character stat window: coloured labels and cream cells, like the game's Character Stat window.
//   renderStatWindow(host, { title, rows: [...], onInput(id, value) })
// A row is one of:
//   { kind: "pink" | "green" | "blue", label: "LEVEL", value: "50" }                 read only
//   { kind: "green", label: "LUK", input: { id: "luk", value: 200, min: 0, max: 999 }, note: "+34 gear" }   editable
//   { kind: "pink", label: "GENDER", view: html`<button…>` }                          any lit template as the value
//   { kind: "sep" }                                                                  a thin separator
// Drawn with lit-html (fresh each time, so the listeners below belong to the new boxes). CSS: design/maple-ui.css (.statw).
import { html, nothing, fresh } from "./view.mjs";

let focusId = null, focusPos = null, typeTimer = null;
/** @param {HTMLElement | null} host @param {{ title?: string, rows?: any[], onInput?: (id: string, value: number) => void }} [o] */
export function renderStatWindow(host, { title = "CHARACTER STAT", rows = [], onInput } = {}) {
  if (!host) return;
  const row = (r) => {
    if (r.kind === "sep") return html`<div class="statw__sep"></div>`;
    const value = r.view ?? (r.input
      ? html`<input type="number" data-id=${r.input.id} .value=${String(r.input.value ?? "")} min=${r.input.min ?? 0} max=${r.input.max ?? 9999} step=${r.input.step ?? 1} aria-label=${r.label}>`
      : html`<span>${r.value}</span>`);
    return html`<div class="statw__row" title=${r.title || nothing}><span class=${`statw__label statw__label--${r.kind || "pink"}`}>${r.label}</span>
      <span class="statw__value">${value}${r.note ? html`<small>${r.note}</small>` : nothing}</span></div>`;
  };
  fresh(html`<div class="statw" role="group" aria-label="Character stats"><div class="statw__head">${title}</div><div class="statw__body">${rows.map(row)}</div></div>`, host);
  // Commit when the box loses focus or Enter is pressed (typing "47" must not re-draw after the "4").
  host.querySelectorAll("input[data-id]").forEach((/** @type {HTMLInputElement} */ inp) => {
    // typing, the arrows and the mouse wheel all count: apply shortly after the last change, then give the box its focus back
    inp.addEventListener("input", () => { clearTimeout(typeTimer); typeTimer = setTimeout(() => { focusId = inp.dataset.id; focusPos = inp.selectionStart; onInput?.(inp.dataset.id, Number(inp.value)); }, 600); });
    inp.addEventListener("change", () => { clearTimeout(typeTimer); focusId = null; onInput?.(inp.dataset.id, Number(inp.value)); }); inp.addEventListener("keydown", (/** @type {KeyboardEvent} */ e) => { if (e.key === "Enter") inp.blur(); }); });
  if (focusId) { const el = /** @type {HTMLInputElement | null} */ (host.querySelector(`input[data-id="${CSS.escape(focusId)}"]`)); if (el) { el.focus(); try { el.setSelectionRange(focusPos ?? el.value.length, focusPos ?? el.value.length); } catch { /* number boxes have no caret */ } } focusId = null; }
}
