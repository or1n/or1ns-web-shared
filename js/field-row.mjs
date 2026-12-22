// A compact field row: label, number box, unit, and a reset-to-default button that shows only when the value differs from the default.
// Pure helpers (`isDefault`, `resetValue`) plus the lit-html row; the number box itself is number-field.mjs (slider off, one line).
import { html, nothing } from "./view.mjs";
import { numberField } from "./number-field.mjs";

export const isDefault = (value, def) => def === undefined || Number(value) === Number(def);
export const resetValue = (def, fallback) => (def === undefined ? fallback : def);
/** @param {{ label: string, value: number, def?: number, min: number, max: number, step?: number, unit?: string, onChange: (v: number) => void, id?: string, slider?: boolean }} o */
export function fieldRow({ label, value, def, min, max, step = 1, unit = "", onChange, id, slider = false }) {
  const changed = !isDefault(value, def);
  return html`<div class="ui-field-row${changed ? " is-changed" : ""}">
    ${numberField({ label, value, min, max, step, unit, onChange, id, slider, hint: "" })}
    ${def === undefined ? nothing : html`<button type="button" class="ui-field-row__reset" ?disabled=${!changed} aria-label=${"Reset " + label + " to " + def} title=${"Reset to " + def} @click=${() => onChange(resetValue(def, value))}>Reset</button>`}
  </div>`;
}
