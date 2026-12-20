// The shared sortable table, drawn with lit-html (the safe, fast way; it replaced the string table() of bento.mjs):
// sort buttons in the header, every cell carries its sort value (data-v), a filter box and pick lists for 8+ rows.
//
//   import { tableView } from "/shared/js/table-view.mjs";
//   render(tableView({ columns, rows, sort }), host);
//   columns: [{ key, label, num?, title?, value?(row), cell?(row) }]
//   cell(row) returns a lit template (html`${r.name}<br><small>${r.town}</small>`) or a plain value, which is shown as text.
//   No cell is ever parsed as HTML, so a name like <img onerror=…> stays text.
// Sorting by clicking: bindSort(host, state, redraw) from bento.mjs works unchanged (it listens for [data-sort] clicks).
import { html, nothing, repeat, asyncAppend } from "./view.mjs";

const FIRST_ROWS = 200, CHUNK = 300;
/** The rest of a big table, CHUNK rows at a time, each after the browser had a moment to paint and take input. */
async function* rowChunks(rows, tr) {
  for (let i = 0; i < rows.length; i += CHUNK) { await new Promise((r) => setTimeout(r, 0)); yield rows.slice(i, i + CHUNK).map(tr); }
}
import { sortRows, sortText, pickLists } from "./table-math.mjs";
import { winTable } from "./table-window-view.mjs";
import { WINDOW_AT } from "./table-window.mjs";

/**
 * @param {{ columns: any[], rows: any[], sort?: { key: string, dir?: number } | null, empty?: string, filters?: boolean, fit?: boolean,
 *           rowKey?: (row: any) => unknown, rowId?: (row: any) => string | number, windowed?: boolean, rowHeight?: number, overscan?: number,
 *           label?: string, selected?: string | number | null, total?: number, onRange?: (r: { start: number, end: number }) => void,
 *           rowTpl?: (row: any, i: number) => unknown, headTpl?: () => unknown, appSort?: boolean, tableClass?: string, wrapClass?: string }} o
 *   rowKey keeps each row's elements when rows move (faster redraws, focus stays).
 *   windowed (C5): only the rows in view are in the DOM. Automatic from WINDOW_AT (150) rows; false opts out, true forces it. rowHeight fixes the row height (else measured);
 *   selected = the rowId of the chosen row (stays marked while scrolled out); total + onRange = a server paged list: rows holds what is loaded so far, onRange({start,end}) asks for more,
 *   rowTpl(row, i) draws a whole <tr> yourself (headTpl() the header cells, appSort: the page sorts, tableClass / wrapClass add classes) for tables whose rows are not plain columns;
 *   sort and filter are then the server's job (bindSort + a new request). label names the scroll region.
 */
export function tableView({ columns, rows, sort = null, empty = "Nothing to show.", filters = true, fit = true, rowKey, rowId, windowed, rowHeight, overscan, label, selected, total, onRange, rowTpl, headTpl, appSort, tableClass, wrapClass }) {
  if (!rows.length && total == null) return html`<p class="empty">${empty}</p>`;
  if (total != null || rowTpl || windowed === true || (windowed !== false && rows.length >= WINDOW_AT)) return winTable({ columns, rows, sort, filters, fit, rowId, rowHeight, overscan, label, selected, total, onRange, rowTpl, headTpl, appSort, tableClass, wrapClass });
  const key = sort?.key, dir = sort?.dir ?? 1;
  const sorted = sortRows(columns, rows, sort);
  const th = (c) => html`<th scope="col" class=${c.num ? "num" : ""} aria-sort=${c.key === key ? (dir > 0 ? "ascending" : "descending") : nothing}><button type="button" class="tt-sort" data-sort=${c.key} title=${c.title || nothing}>${c.label}${c.key === key ? html`<span class="sort-glyph" aria-hidden="true">${dir > 0 ? " ▲" : " ▼"}</span>` : nothing}</button></th>`;
  const td = (c, r) => html`<td class=${c.num ? "num" : ""} data-v=${sortText(c, r)}>${c.cell ? c.cell(r) : r[c.key] ?? ""}</td>`;
  // rowId: each row is clickable and reachable with Tab (class row-click, data-id); the page listens for the click or Enter
  const tr = rowId ? (r) => html`<tr class="row-click" tabindex="0" data-id=${rowId(r)}>${columns.map((c) => td(c, r))}</tr>` : (r) => html`<tr>${columns.map((c) => td(c, r))}</tr>`;
  // big tables: the first rows draw at once, the rest follow in chunks between frames, so the page shows and scrolls straight away
  const body = rowKey ? repeat(sorted, rowKey, tr)
    : sorted.length > FIRST_ROWS * 1.5 ? [sorted.slice(0, FIRST_ROWS).map(tr), asyncAppend(rowChunks(sorted.slice(FIRST_ROWS), tr))]
    : sorted.map(tr);
  const picks = pickLists(columns, rows);
  const bar = filters && rows.length >= 8
    ? html`<div class="filters tt-filters"><label class="field"><span class="field__label">Filter rows</span><input type="search" class="tt-q" placeholder="Type to filter"></label>${picks.map((p) => html`<label class="field tt-pick"><span class="field__label">${p.label}</span><select data-col=${p.index}><option value="">All</option>${p.values.map((v) => html`<option>${v}</option>`)}</select></label>`)}<span class="small muted tt-count"></span></div>`
    : nothing;
  return html`${bar}<div class="table-wrap"><table class=${`sort-table${fit ? " sort-table--fit" : ""}`}><thead><tr>${columns.map(th)}</tr></thead><tbody>${body}</tbody></table></div>`;
}
