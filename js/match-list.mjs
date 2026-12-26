// Things waiting to be matched: each with its candidates, how sure the match is and why, and accept or reject. Also a paid-of-total
// line. Styles: design/ui-match.css.
//   matchList({ items: [{ id, title, value, sub, options: [{ id, title, sub, value, score, reasons: ["Same week"] }] }],
//     labels: { accept: "Link", reject: "Not this one", dismiss: "Not a payback", sure: (n) => `${n}% sure` }, onAccept, onReject, onDismiss })
import { html, nothing, sty } from "./view.mjs";

export const HIGH = 75, MEDIUM = 55;
/** "high", "medium" or "low" for a score of 0 to 100. Pure. */
export const confidence = (score) => (score >= HIGH ? "high" : score >= MEDIUM ? "medium" : "low");
/** Whole percent of total that is paid, 0 to 100. Pure. */
export const paidPct = (paid, total) => (total > 0 ? Math.min(Math.max(Math.round((paid / total) * 100), 0), 100) : 0);

/** A named amount of something paid: label, bar, text. */
export const paidLine = ({ label, paid, total, text }) => html`<div class=${`ui-paid ${paid >= total ? "ui-paid--done" : "ui-paid--open"}`}>
  <span data-no-translate>${label}</span>
  <span class="meter" role="meter" aria-label=${label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${paidPct(paid, total)}><span class="meter__fill" ${sty(`--pct:${paidPct(paid, total)}`)}></span></span>
  <span class="small">${text}</span></div>`;

/** @param {{ items: any[], labels: { accept: string, reject: string, dismiss?: string, sure: (n: number) => string }, onAccept: (item: any, option: any) => void, onReject: (item: any, option: any) => void, onDismiss?: (item: any) => void }} o */
export function matchList({ items, labels, onAccept, onReject, onDismiss }) {
  return html`<ul class="ui-match">${items.map((item) => html`<li class="ui-match__item">
    <div class="ui-match__head"><div><div class="ui-match__title" data-no-translate>${item.title}</div>${item.sub ? html`<div class="small muted" data-no-translate>${item.sub}</div>` : nothing}</div>
      <div class="cluster"><span class="ui-match__value">${item.value}</span>${onDismiss ? html`<button type="button" class="btn btn--ghost btn--sm" @click=${() => onDismiss(item)}>${labels.dismiss}</button>` : nothing}</div></div>
    ${item.options.map((o) => html`<div class=${`ui-match__option ui-match__option--${confidence(o.score)}`}>
      <div class="ui-match__body"><span data-no-translate>${o.title}</span>${o.sub ? html`<span class="small muted" data-no-translate>${o.sub}</span>` : nothing}
        <span class="ui-match__why"><span class="badge badge--${confidence(o.score) === "high" ? "good" : confidence(o.score) === "medium" ? "warn" : "muted"}">${labels.sure(o.score)}</span>${(o.reasons ?? []).map((r) => html`<span class="badge badge--muted">${r}</span>`)}</span></div>
      <span class="ui-match__value">${o.value}</span>
      <div class="ui-match__actions"><button type="button" class="btn btn--primary btn--sm" @click=${() => onAccept(item, o)}>${labels.accept}</button>
        <button type="button" class="btn btn--ghost btn--sm" @click=${() => onReject(item, o)}>${labels.reject}</button></div>
    </div>`)}
  </li>`)}</ul>`;
}
