// A property section card with Basic / Advanced disclosure: the title row, the always-visible Basic fields, and an Advanced part behind a button
// (aria-expanded, aria-controls, Enter/Space via a real button). The open state is remembered per section through `store` ({ get(key), set(key, bool) }),
// e.g. the central store of the app; without a store it is kept in memory. lit-html; looks in shared/design/components-canvas.css (ui-section-card).
import { html, nothing } from "./view.mjs";

const mem = new Map();
/** In-memory fallback store. */
export const memoryStore = { get: (k) => mem.get(k), set: (k, v) => { mem.set(k, v); } };
/** Is the Advanced part open? Unknown sections are closed. */
export const isAdvancedOpen = (store, key) => !!(store || memoryStore).get("section-adv:" + key);
/** Flip and save; returns the new state. */
export function toggleAdvanced(store, key) { const s = store || memoryStore, v = !isAdvancedOpen(s, key); s.set("section-adv:" + key, v); return v; }
/** @param {{ key: string, title: string, hint?: string, basic: any, advanced?: any, store?: { get: (k: string) => any, set: (k: string, v: any) => void }, onToggle?: (open: boolean) => void, actions?: any, advancedLabel?: string }} o */
export function sectionCard({ key, title, hint, basic, advanced, store, onToggle, actions, advancedLabel = "Advanced" }) {
  const open = isAdvancedOpen(store, key), id = "sc-" + key.replace(/[^a-z0-9]+/gi, "-");
  return html`<section class="ui-section-card" aria-labelledby=${id + "-t"}>
    <header class="ui-section-card__head"><h3 class="ui-section-card__title" id=${id + "-t"}>${title}</h3>${actions || nothing}</header>
    ${hint ? html`<p class="ui-section-card__hint">${hint}</p>` : nothing}
    <div class="ui-section-card__basic">${basic}</div>
    ${advanced ? html`<button type="button" class="ui-section-card__toggle" aria-expanded=${open ? "true" : "false"} aria-controls=${id + "-a"} @click=${() => onToggle?.(toggleAdvanced(store, key))}>${advancedLabel}</button>
      <div class="ui-section-card__advanced" id=${id + "-a"} ?hidden=${!open}>${advanced}</div>` : nothing}
  </section>`;
}
