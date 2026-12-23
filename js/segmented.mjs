// A choice clicked through as buttons (icons, short words or both), one pressed; every button has a tooltip. Arrow keys move the choice.
// Looks: ui-seg (+ ui-seg--icons) in shared/design. lit-html.
import { html, svg, nothing } from "./view.mjs";

/** The next value for a key press (stays inside the list); null when the key does not move. */
export function nextChoice(values, value, key) {
  const i = values.indexOf(value), last = values.length - 1;
  const n = key === "ArrowRight" || key === "ArrowDown" ? Math.min(last, i + 1) : key === "ArrowLeft" || key === "ArrowUp" ? Math.max(0, i - 1) : key === "Home" ? 0 : key === "End" ? last : null;
  return n === null ? null : values[n];
}
const rects = (list) => svg`<svg class="ui-seg__icon" viewBox="0 0 32 16" aria-hidden="true">${list.map(([x, y, w, h, o = 1]) => svg`<rect x=${x} y=${y} width=${w} height=${h} opacity=${o}></rect>`)}</svg>`;
/** A small picture from rectangles [x, y, w, h, opacity?] on a 32 x 16 field, drawn in the button's text colour. */
export const segIcon = (list) => rects(list);

/** @param {{ label: string, value: any, options: { value: any, title: string, text?: string, icon?: any }[], onChange: (v: any) => void, showLabel?: boolean, caption?: boolean }} o */
export function segmented({ label, value, options, onChange, showLabel = true, caption = false }) {
  const chosen = caption ? options.find((o) => o.value === value) : null;
  const values = options.map((o) => o.value);
  const key = (e) => { const n = nextChoice(values, value, e.key); if (n === null) return; e.preventDefault(); if (n !== value) onChange(n); /** @type {HTMLElement} */ (e.currentTarget.parentElement?.children[values.indexOf(n)])?.focus(); };
  return html`<div class="ui-segfield">${showLabel ? html`<span class="ui-segfield__label">${label}</span>` : nothing}
    <div class="ui-seg ui-seg--icons" role="radiogroup" aria-label=${label}>${options.map((o) => html`<button type="button" class="btn" role="radio" aria-checked=${String(o.value === value)} aria-pressed=${String(o.value === value)}
      tabindex=${o.value === value || (!values.includes(value) && o === options[0]) ? "0" : "-1"} title=${o.title} aria-label=${o.title} @click=${() => onChange(o.value)} @keydown=${key}>${o.icon ?? nothing}${o.text ? html`<span>${o.text}</span>` : nothing}</button>`)}</div>${chosen ? html`<span class="ui-segfield__caption">${chosen.title}</span>` : nothing}</div>`;
}
