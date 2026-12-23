// A row's actions behind one "⋯" button. The menu is a popover, so it opens in the top layer: no scroll box, frame or dimmed row can hide it,
// and Escape or a click elsewhere closes it (the browser does that). Looks: ui-menu. lit-html.
import { html } from "./view.mjs";

/** Where the menu goes: under the button, its right edge on the button's, above it when there is no room below; always inside the window. */
export function menuPosition(button, menu, view) {
  const below = button.bottom + 2, top = below + menu.height <= view.height ? below : Math.max(0, button.top - 2 - menu.height);
  return { top, left: Math.max(0, Math.min(view.width - menu.width, button.right - menu.width)) };
}
const place = (e) => {
  if (e.newState !== "open") return;
  const menu = /** @type {HTMLElement} */ (e.target), button = menu.previousElementSibling; if (!button) return;
  const p = menuPosition(button.getBoundingClientRect(), menu.getBoundingClientRect(), { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });
  menu.style.top = p.top + "px"; menu.style.left = p.left + "px";
};
/** @param {{ id: string, label: string, items: { text: string, label?: string, danger?: boolean, disabled?: boolean, run: () => void }[] }} o id = unique on the page */
export function rowMenu({ id, label, items }) {
  const key = "menu-" + id.replace(/[^a-z0-9_-]+/gi, "-");
  return html`<span class="ui-rowmenu" @click=${(e) => e.stopPropagation()} @keydown=${(e) => e.stopPropagation()}>
    <button type="button" class="btn btn--sm" popovertarget=${key} aria-label=${label} title=${label}>⋯</button>
    <div class="ui-menu" id=${key} popover="auto" role="group" aria-label=${label} @toggle=${place}>${items.map((i) => html`<button type="button" class=${i.danger ? "btn btn--sm btn--danger" : "btn btn--sm"} aria-label=${i.label ?? i.text} ?disabled=${!!i.disabled}
      @click=${(e) => { e.currentTarget.parentElement.hidePopover(); i.run(); }}>${i.text}</button>`)}</div></span>`;
}
