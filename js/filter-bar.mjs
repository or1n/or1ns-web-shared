// A row of filters from a short description: drop-downs (optionally grouped) and number boxes, with a reset button.
//   filterBar({ filters, values, onChange, label })   -> lit template
//   filters: [{ key, label, type: "select" | "number", options: [[value, text]] | [{ group, options: [[value, text]] }], min, max, step, any }]
//   values:  { key: "text" }  (empty = no filter)      onChange(values) is called with a new object on every change and on reset
//   filterQuery(values)  "&a=1&b=2" of the filters that are set, for a request
import { html, live, nothing } from "./view.mjs";

/** @param {Record<string, unknown>} values */
export function filterQuery(values) {
  return Object.entries(values || {}).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("");
}
/** The values with one filter changed; an empty value takes the filter out. @param {Record<string, string>} values @param {string} key @param {string} value */
export function withFilter(values, key, value) {
  const next = { ...values };
  if (value === "") delete next[key]; else next[key] = value;
  return next;
}

/** @param {{ filters: any[], values: Record<string, string>, onChange: (v: Record<string, string>) => void, label?: string }} o */
export function filterBar({ filters, values, onChange, label = "Filters" }) {
  const set = (/** @type {string} */ key) => (/** @type {any} */ e) => onChange(withFilter(values, key, e.target.value.trim()));
  const option = ([v, t], cur) => html`<option value=${v} ?selected=${String(v) === cur}>${t}</option>`;
  const field = (/** @type {any} */ f) => {
    const cur = values[f.key] ?? "";
    const control = f.type === "number"
      ? html`<input class="input" type="number" min=${f.min ?? nothing} max=${f.max ?? nothing} step=${f.step ?? nothing} placeholder=${f.any ?? "Any"} .value=${live(cur)} @change=${set(f.key)}>`
      : html`<select class="select" @change=${set(f.key)}><option value="">${f.any ?? "All"}</option>${(f.options || []).map((o) => (Array.isArray(o) ? option(/** @type {[any, any]} */ (o), cur) : html`<optgroup label=${o.group}>${o.options.map((x) => option(x, cur))}</optgroup>`))}</select>`;
    return html`<label class="field"><span class="field__label">${f.label}</span>${control}</label>`;
  };
  return html`<div class="filters" role="group" aria-label=${label}>${filters.map(field)}<button type="button" class="btn btn--sm btn--ghost" ?disabled=${!Object.keys(values).length} @click=${() => onChange({})}>Reset</button></div>`;
}
