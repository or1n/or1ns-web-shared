// A row of chips that switch things on and off by clicking (accounts, kinds, series). Nothing chosen means everything.
// Styles: .chip-toggle (components-base.css) and .ui-chips (design/ui-controls.css).
//   toggleChips({ label: "Accounts", items: [{ id: "a", label: "Current" }], chosen: ["a"], onChange: (ids) => {}, all: "All" })
import { html, nothing } from "./view.mjs";

/** The new selection after clicking `id`: an empty list means all are on; turning every one off goes back to all. Pure. */
export function toggled(all, chosen, id) {
  const on = new Set(chosen.length ? chosen : all);
  if (on.has(id)) on.delete(id); else on.add(id);
  return !on.size || on.size === all.length ? [] : all.filter((x) => on.has(x));
}

/** @param {{ items: { id: string, label: string }[], chosen?: string[], onChange: (ids: string[]) => void, label: string, all?: string }} o */
export function toggleChips({ items, chosen = [], onChange, label, all }) {
  const ids = items.map((i) => i.id);
  return html`<div class="ui-chips" role="group" aria-label=${label}><span class="ui-chips__label">${label}</span>
    ${all ? html`<button type="button" class="btn btn--sm ${chosen.length ? "btn--ghost" : ""}" aria-pressed=${String(!chosen.length)} @click=${() => onChange([])}>${all}</button>` : nothing}
    ${items.map((i) => html`<button type="button" class="chip-toggle" data-no-translate aria-pressed=${String(!chosen.length || chosen.includes(i.id))} @click=${() => onChange(toggled(ids, chosen, i.id))}>${i.label}</button>`)}
  </div>`;
}
