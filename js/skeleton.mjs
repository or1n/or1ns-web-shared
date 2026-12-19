// Skeleton screens: grey shapes where the content will be, instead of a spinner, so the page keeps its layout
// and feels ready at once. Drawn with lit-html; style in /shared/design/components.css (.skel).
//
//   import { skeleton } from "/shared/js/skeleton.mjs";
//   render(skeleton({ rows: 8, cols: 4 }), tableHost);            // a table that is loading
//   render(data ? table(data) : skeleton({ lines: 3 }), host);    // text lines
import { html, sty } from "./view.mjs";

/** @param {{ rows?: number, cols?: number, lines?: number, label?: string }} [o] */
export function skeleton({ rows = 0, cols = 3, lines = 3, label = "Loading" } = {}) {
  const n = (k) => Array.from({ length: k }, (_, i) => i);
  // aria-busy + a hidden label so screen readers hear "Loading" once, not every grey bar
  if (rows) return html`<div class="skel-table" role="status" aria-busy="true" aria-label=${label}>${n(rows).map(() => html`<div class="skel-row" ${sty(`--cols:${cols}`)}>${n(cols).map(() => html`<span class="skel"></span>`)}</div>`)}</div>`;
  return html`<div class="skel-lines" role="status" aria-busy="true" aria-label=${label}>${n(lines).map((i) => html`<span class="skel" ${sty(`width:${i === lines - 1 ? 60 : 100}%`)}></span>`)}</div>`;
}
