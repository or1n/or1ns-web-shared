// The shared sortable table, drawn with lit-html (the safe, fast way). Same look and behaviour as bento.mjs table():
// sort buttons in the header, every cell carries its sort value (data-v), a filter box and pick lists for 8+ rows.
//
//   import { tableView } from "/shared/js/table-view.mjs";
//   render(tableView({ columns, rows, sort }), host);
//   columns: [{ key, label, num?, title?, value?(row), cell?(row) }]
//   cell(row) returns a lit template (html`${r.name}<br><small>${r.town}</small>`) or a plain value, which is shown as text.
//   No cell is ever parsed as HTML, so a name like <img onerror=…> stays text.
// Sorting by clicking: bindSort(host, state, redraw) from bento.mjs works unchanged (it listens for [data-sort] clicks).
import { html, nothing, repeat } from "./view.mjs";
import { sortRows, sortText, pickLists } from "./table-math.mjs";

/**
 * @param {{ columns: any[], rows: any[], sort?: { key: string, dir?: number } | null, empty?: string, filters?: boolean, fit?: boolean,
 *           rowKey?: (row: any) => unknown, rowId?: (row: any) => string | number }} o   rowKey keeps each row's elements when rows move (faster redraws, focus stays)
 */
export function tableView({ columns, rows, sort = null, empty = "Nothing to show.", filters = true, fit = true, rowKey, rowId }) {
  if (!rows.length) return html`<p class="empty">${empty}</p>`;
  const key = sort?.key, dir = sort?.dir ?? 1;
  const sorted = sortRows(columns, rows, sort);
  const th = (c) => html`<th scope="col" class=${c.num ? "num" : ""} aria-sort=${c.key === key ? (dir > 0 ? "ascending" : "descending") : nothing}><button type="button" class="tt-sort" data-sort=${c.key} title=${c.title || nothing}>${c.label}${c.key === key ? html`<span class="sort-glyph" aria-hidden="true">${dir > 0 ? " ▲" : " ▼"}</span>` : nothing}</button></th>`;
  const td = (c, r) => html`<td class=${c.num ? "num" : ""} data-v=${sortText(c, r)}>${c.cell ? c.cell(r) : r[c.key] ?? ""}</td>`;
  // rowId: each row is clickable and reachable with Tab (class row-click, data-id); the page listens for the click or Enter
  const tr = rowId ? (r) => html`<tr class="row-click" tabindex="0" data-id=${rowId(r)}>${columns.map((c) => td(c, r))}</tr>` : (r) => html`<tr>${columns.map((c) => td(c, r))}</tr>`;
  const body = rowKey ? repeat(sorted, rowKey, tr) : sorted.map(tr);
  const picks = pickLists(columns, rows);
  const bar = filters && rows.length >= 8
    ? html`<div class="filters tt-filters"><label class="field"><span class="field__label">Filter rows</span><input type="search" class="tt-q" placeholder="Type to filter"></label>${picks.map((p) => html`<label class="field tt-pick"><span class="field__label">${p.label}</span><select data-col=${p.index}><option value="">All</option>${p.values.map((v) => html`<option>${v}</option>`)}</select></label>`)}<span class="small muted tt-count"></span></div>`
    : nothing;
  return html`${bar}<div class="table-wrap"><table class=${`sort-table${fit ? " sort-table--fit" : ""}`}><thead><tr>${columns.map(th)}</tr></thead><tbody>${body}</tbody></table></div>`;
}
