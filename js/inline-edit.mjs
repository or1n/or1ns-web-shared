// A line of text that is edited in place: click it, type, Enter or leaving saves, Escape keeps the old text. Styles: design/ui-match.css.
//   inlineEdit({ value: row.note, label: "What it is for", placeholder: "Add a description", onSave: (text) => {} })
import { html, live } from "./view.mjs";

/** The text to save, or null when nothing changed. Pure. */
export const changed = (before, after, max = 160) => { const next = String(after ?? "").trim().slice(0, max); return next === String(before ?? "").trim() ? null : next; };

const swap = (host, editing) => {
  const [show, input] = host.children;
  show.hidden = editing; input.hidden = !editing;
};

/** @param {{ value?: string, label: string, placeholder?: string, maxLength?: number, onSave: (text: string) => void }} o */
export function inlineEdit({ value = "", label, placeholder = "", maxLength = 160, onSave }) {
  const open = (e) => { const host = e.currentTarget.parentElement, input = host.children[1]; input.value = value; swap(host, true); input.focus(); };
  const close = (e, keep) => {
    const input = e.target;
    if (input.hidden) return;
    swap(input.parentElement, false);
    const next = keep ? changed(value, input.value, maxLength) : null;
    if (next !== null) onSave(next);
  };
  return html`<span class="ui-editable"><button type="button" class="ui-editable__show" title=${label} data-empty=${String(!value)} data-no-translate @click=${open}>${value || placeholder}</button><input hidden class="input" aria-label=${label} maxlength=${maxLength} .value=${live(value)}
    @keydown=${(e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); close(e, e.key === "Enter"); } }} @blur=${(e) => close(e, true)}></span>`;
}
