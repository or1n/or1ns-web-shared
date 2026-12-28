// Filters and sorting as buttons instead of long drop-downs. Nothing chosen means everything; a click adds a choice, a second
// click takes it away. A long list shows the first `limit` choices (and every chosen one) with a button for the rest.
// Styles: .ui-choice (design/ui-controls.css) on top of .btn.
//   choiceFilter({ label: "Year", options: [{ value: "2026", label: "2026", count: 4 }], chosen: ["2026"], onChange: (values) => {},
//                  all: "All", multi: true, limit: 12, open: false, onOpen: (open) => {}, more: "More", fewer: "Fewer", inline: false })  inline: for a toolbar
//   sortButtons({ label: "Sort", options: [{ value: "date", label: "Date", dir: "desc" }], value: { by: "date", dir: "desc" }, onChange, asc: "ascending", desc: "descending" })
import { html, nothing } from "./view.mjs";

/** The chosen values after clicking `value`. With `multi` off a click picks only that one; clicking it again clears. Pure. */
export function picked(chosen, value, multi = true) {
  if (chosen.includes(value)) return chosen.filter((x) => x !== value);
  return multi ? [...chosen, value] : [value];
}

/** The options to show while the list is folded: the first `limit` and every chosen one, in the given order. Pure. */
export function shown(options, chosen, limit, open) {
  if (open || !limit || options.length <= limit) return options;
  return options.filter((o, i) => i < limit || chosen.includes(o.value));
}

/** The next sort after clicking `option`: the same key turns around, another key starts in its own direction. Pure. */
export function nextSort(value, option) {
  if (value.by !== option.value) return { by: option.value, dir: option.dir ?? "asc" };
  return { by: value.by, dir: value.dir === "asc" ? "desc" : "asc" };
}

/**
 * @param {{ label: string, options: { value: string, label: any, count?: number }[], chosen?: string[], onChange: (values: string[]) => void,
 *   all?: string, multi?: boolean, limit?: number, open?: boolean, onOpen?: (open: boolean) => void, more?: string, fewer?: string, inline?: boolean }} o
 */
export function choiceFilter({ label, options, chosen = [], onChange, all, multi = true, limit = 0, open = false, onOpen, more = "More", fewer = "Fewer", inline = false }) {
  const list = shown(options, chosen, onOpen ? limit : 0, open);
  const folds = !!onOpen && !!limit && options.length > limit;
  return html`<div class=${inline ? "ui-choice ui-choice--inline" : "ui-choice"} role="group" aria-label=${label}><span class="ui-choice__label">${label}</span><div class="ui-choice__list">
    ${all ? html`<button type="button" class="btn btn--sm" aria-pressed=${String(!chosen.length)} @click=${() => chosen.length && onChange([])}>${all}</button>` : nothing}
    ${list.map((o) => html`<button type="button" class="btn btn--sm" data-value=${o.value} data-no-translate aria-pressed=${String(chosen.includes(o.value))} @click=${() => onChange(picked(chosen, o.value, multi))}>${o.label}${o.count === undefined ? nothing : html` <span class="ui-choice__count">${o.count}</span>`}</button>`)}
    ${folds ? html`<button type="button" class="btn btn--sm btn--ghost" aria-expanded=${String(open)} @click=${() => onOpen(!open)}>${open ? fewer : `${more} (${options.length - list.length})`}</button>` : nothing}
  </div></div>`;
}

/**
 * @param {{ label: string, options: { value: string, label: string, dir?: string }[], value: { by: string, dir: string },
 *   onChange: (v: { by: string, dir: string }) => void, asc?: string, desc?: string }} o
 */
export function sortButtons({ label, options, value, onChange, asc = "ascending", desc = "descending" }) {
  return html`<div class="ui-choice" role="group" aria-label=${label}><span class="ui-choice__label">${label}</span><div class="ui-choice__list">
    ${options.map((o) => {
      const on = o.value === value.by, way = value.dir === "asc" ? asc : desc;
      return html`<button type="button" class="btn btn--sm" data-value=${o.value} aria-pressed=${String(on)} title=${on ? way : nothing} aria-label=${on ? `${o.label}, ${way}` : o.label}
        @click=${() => onChange(nextSort(value, o))}>${o.label}${on ? html` <span aria-hidden="true">${value.dir === "asc" ? "↑" : "↓"}</span>` : nothing}</button>`;
    })}
  </div></div>`;
}
