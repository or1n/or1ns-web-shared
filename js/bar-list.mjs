// A list of labelled horizontal bars (amounts per category, income against spending per month). Styles: design/ui-bars.css.
//   import { barList } from "/shared/js/bar-list.mjs";
//   barList({ label: "Spending", items: [{ label: "Food", values: [{ value: 1200, text: "12,00", tone: "bad" }] }], onPick: (item) => {} })
// Every bar is scaled to the largest absolute value in the list; the number stands next to it as text, so nothing depends on colour alone.
import { html, nothing, sty } from "./view.mjs";

/** Width in percent for each value, against the largest of all. Pure. */
export function barWidths(items) {
  const max = Math.max(0, ...items.flatMap((i) => i.values.map((v) => Math.abs(v.value))));
  return items.map((i) => i.values.map((v) => (max ? Math.round((Math.abs(v.value) / max) * 1000) / 10 : 0)));
}

/** `cls` on an item (for example a tone from design/ui-tones.css) marks its row. @param {{ items: { cls?: string, label: any, values: { value: number, text: string, tone?: string, name?: string }[] }[], label?: string, onPick?: (item: any) => void }} o */
export function barList({ items, label = "", onPick }) {
  const widths = barWidths(items);
  return html`<ul class="ui-bars" aria-label=${label || nothing}>${items.map((item, i) => html`<li class=${`ui-bars__row${item.cls ? ` ${item.cls}` : ""}`}>
    ${onPick ? html`<button type="button" class="ui-bars__label ui-bars__pick" @click=${() => onPick(item)}>${item.label}</button>` : html`<span class="ui-bars__label">${item.label}</span>`}
    <span class="ui-bars__set">${item.values.map((v, j) => html`<span class="ui-bars__line" title=${v.name || nothing}>
      <span class="ui-bars__track" aria-hidden="true"><span class=${`ui-bars__fill${v.tone ? ` ui-bars__fill--${v.tone}` : ""}`} ${sty(`width:${widths[i][j]}%`)}></span></span>
      <span class="ui-bars__value">${v.name ? html`<span class="ui-bars__name">${v.name} </span>` : nothing}${v.text}</span></span>`)}</span>
  </li>`)}</ul>`;
}
