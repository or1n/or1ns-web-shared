// The windowed body of tableView() (ROADMAP C5): a directive that owns the scroll box, the header, the filter bar and only the rows in view.
// It sorts and filters in memory (or, with `total` + `onRange`, leaves both to the server and asks for the rows that scroll into view).
// Maths is in table-window.mjs and table-math.mjs; this file is the lit-html part. Options: see tableView() in table-view.mjs.
import { html, nothing, ref, sty } from "./view.mjs";
import { AsyncDirective } from "../vendor/lit-html/async-directive.js";
import { directive } from "../vendor/lit-html/directive.js";
import { sortRows, sortText, pickLists, filterRows } from "./table-math.mjs";
import { windowRange, layoutPieces, moveRow, scrollToRow, missingRange, overscanFor, rescaleTop } from "./table-window.mjs";

class WinTable extends AsyncDirective {
  /** @type {any} */ o = null;
  /** @type {HTMLElement | null} */ wrap = null;
  /** @type {number[] | undefined} */ shown; rowH = 0; viewH = 600; headH = 36; top = 0; q = ""; picks = /** @type {[number, string][]} */ ([]);
  /** @type {{ key: string, dir: number } | null} */ own = null; lastSort = "";
  /** @type {number | null} */ pin = null; raf = 0; rangeTimer = 0; key = "";
  /** @param {unknown} _o */ render(_o) { return this.#tpl(); }
  /** @param {any} _part @param {[any]} args */
  update(_part, [o]) {
    const s = `${o.sort?.key ?? ""}:${o.sort?.dir ?? 1}`;
    if (s !== this.lastSort) { this.lastSort = s; this.own = null; }
    this.o = o; this.#forget(); this.#measureSoon();
    return this.#tpl();
  }
  disconnected() { cancelAnimationFrame(this.raf); clearTimeout(this.rangeTimer); }
  get server() { return this.o.total != null; }
  /** kept until the data, the sort or a filter changes: a scroll frame must not sort thousands of rows again */
  #cache = /** @type {{ rows?: any[], picks?: any[] }} */ ({});
  #forget() { this.#cache = {}; }
  /** the rows after sort and filter (server mode: as given, the server did both) */
  #rows() {
    const o = this.o; if (this.server || o.appSort) return o.rows;
    return (this.#cache.rows ??= sortRows(o.columns, filterRows(o.columns, o.rows, this.q, this.picks), this.own || o.sort));
  }
  #tpl() {
    const o = this.o, rows = this.#rows(), count = this.server ? o.total : rows.length;
    const rowH = this.rowH || o.rowHeight || 34;
    const w = windowRange({ count, rowH, scrollTop: this.top, viewH: this.viewH, overscan: o.overscan ?? overscanFor(this.viewH, rowH) });
    this.shown = [w.start, w.end];
    const sort = this.own || o.sort, key = sort?.key, dir = sort?.dir ?? 1, cols = o.columns;
    const th = (c) => html`<th scope="col" class=${c.num ? "num" : ""} aria-sort=${c.key === key ? (dir > 0 ? "ascending" : "descending") : nothing}><button type="button" class="tt-sort" data-sort=${c.key} title=${c.title || nothing} @click=${(e) => this.#sortBy(e, c.key)}>${c.label}${c.key === key ? html`<span class="sort-glyph" aria-hidden="true">${dir > 0 ? " ▲" : " ▼"}</span>` : nothing}</button></th>`;
    const td = (c, r) => html`<td class=${c.num ? "num" : ""} data-v=${sortText(c, r)}>${c.cell ? c.cell(r) : r[c.key] ?? ""}</td>`;
    const tr = (i) => {
      const r = rows[i];
      if (r !== undefined && o.rowTpl) return o.rowTpl(r, i);
      if (r === undefined) return html`<tr class="tt-ghost" data-i=${i} aria-rowindex=${i + 2} aria-busy="true"><td colspan=${cols.length}>Loading…</td></tr>`;
      const id = o.rowId ? o.rowId(r) : null, sel = o.selected != null && id === o.selected;
      return o.rowId
        ? html`<tr class=${"row-click" + (sel ? " is-selected" : "")} tabindex="0" data-i=${i} data-id=${id} aria-rowindex=${i + 2} aria-current=${sel ? "true" : nothing}>${cols.map((c) => td(c, r))}</tr>`
        : html`<tr data-i=${i} aria-rowindex=${i + 2}>${cols.map((c) => td(c, r))}</tr>`;
    };
    const pieces = layoutPieces({ ...w, count, rowH }, this.pin != null && this.pin < count ? this.pin : null)
      .map((p) => "pad" in p ? html`<tr class="tt-pad" aria-hidden="true"><td colspan=${cols.length} ${sty(`height:${p.pad}px`)}></td></tr>` : tr(p.i));
    const picks = this.server ? [] : (this.#cache.picks ??= pickLists(cols, o.rows));
    const bar = o.filters !== false && !this.server && o.rows.length >= 8
      ? html`<div class="filters tt-filters" data-win><label class="field"><span class="field__label">Filter rows</span><input type="search" class="tt-q" placeholder="Type to filter" .value=${this.q} @input=${(e) => { this.q = e.target.value; this.#refilter(); }}></label>${picks.map((p) => html`<label class="field tt-pick"><span class="field__label">${p.label}</span><select data-col=${p.index} @change=${(e) => { this.#pick(p.index, e.target.value); }}><option value="">All</option>${p.values.map((v) => html`<option>${v}</option>`)}</select></label>`)}<span class="small muted tt-count">${this.q || this.picks.length ? `${rows.length} of ${o.rows.length} rows` : ""}</span></div>`
      : nothing;
    return html`${bar}<div class=${"table-wrap tt-win" + (o.wrapClass ? " " + o.wrapClass : "")} tabindex="0" role="region" aria-label=${o.label || "Table"} data-tt-win data-count=${count} ${ref((el) => this.#attach(el))} @scroll=${() => this.#onScroll()} @keydown=${(e) => this.#onKey(e)} @focusin=${(e) => this.#onFocus(e)}><table class=${`sort-table tt-win-table${o.fit === false ? "" : " sort-table--fit"}${o.tableClass ? " " + o.tableClass : ""}`} aria-rowcount=${count + 1}>${o.colgroup ?? nothing}<thead><tr aria-rowindex="1">${o.headTpl ? o.headTpl() : cols.map(th)}</tr></thead><tbody>${pieces}</tbody></table></div>`;
  }
  /** @param {Element | undefined} el */
  #attach(el) { if (el && el !== this.wrap) { this.wrap = /** @type {HTMLElement} */ (el); this.#measureSoon(); } }
  #redraw() { if (this.isConnected) this.setValue(this.#tpl()); }
  #sortBy(e, key) {
    if (this.server || this.o.appSort || e.currentTarget.closest("[data-sort-bound]")) return;   // the page sorts (bindSort) or the server does
    const cur = this.own || this.o.sort;
    this.own = { key, dir: cur?.key === key ? -(cur.dir ?? 1) : 1 };
    this.#forget();
    this.#reset(); this.#redraw();
  }
  #refilter() { this.#forget(); this.#reset(); this.#redraw(); }
  #pick(index, v) { this.picks = this.picks.filter(([i]) => i !== index); if (v) this.picks.push([index, v]); this.#refilter(); }
  #reset() { this.top = 0; this.pin = null; if (this.wrap) this.wrap.scrollTop = 0; }
  #onScroll() {
    if (this.raf || !this.wrap) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0; if (!this.wrap) return;
      this.top = this.wrap.scrollTop;
      const count = this.server ? this.o.total : this.#rows().length;
      const w = windowRange({ count, rowH: this.rowH || 34, scrollTop: this.top, viewH: this.viewH, overscan: this.o.overscan ?? overscanFor(this.viewH, this.rowH || 34) });
      if (w.start !== this.shown?.[0] || w.end !== this.shown?.[1]) { this.#redraw(); this.#ask(w); }
    });
  }
  #ask(w) {
    const m = this.server && this.o.onRange ? missingRange(w.start, w.end, this.o.rows.length) : null;
    if (!m) return;
    clearTimeout(this.rangeTimer); this.rangeTimer = /** @type {any} */ (setTimeout(() => this.o.onRange(m), 120));
  }
  #onFocus(e) { const r = e.target.closest?.("tr[data-i]"); this.pin = r ? Number(r.dataset.i) : null; }
  #onKey(e) {
    const r = e.target.closest?.("tr[data-i]"); if (!r || !this.wrap) return;
    const count = this.server ? this.o.total : this.#rows().length, h = this.rowH || 34;
    const to = moveRow(e.key, Number(r.dataset.i), count, Math.floor((this.viewH - this.headH) / h)); if (to == null) return;
    e.preventDefault();
    this.top = this.wrap.scrollTop = scrollToRow(to, { rowH: h, scrollTop: this.wrap.scrollTop, viewH: this.viewH, headH: this.headH });
    this.pin = to; this.#redraw();
    /** @type {HTMLElement | null} */ (this.wrap.querySelector(`tr[data-i="${to}"]`))?.focus({ preventScroll: true });
    this.#ask(windowRange({ count, rowH: h, scrollTop: this.top, viewH: this.viewH, overscan: this.o.overscan ?? overscanFor(this.viewH, this.rowH || 34) }));
  }
  #measureSoon() {
    queueMicrotask(() => requestAnimationFrame(() => {
      const w = this.wrap; if (!w || !this.isConnected) return;
      const vh = w.clientHeight || this.viewH, hh = w.querySelector("thead")?.getBoundingClientRect().height || this.headH;
      const rows = [...w.querySelectorAll("tbody tr[data-i]")];
      const h = this.o.rowHeight || (rows.length ? rows.reduce((s, t) => s + t.getBoundingClientRect().height, 0) / rows.length : 0);
      const change = Math.abs(vh - this.viewH) > 1 || Math.abs(hh - this.headH) > 1 || (h > 0 && Math.abs(h - (this.rowH || 0)) > 0.5);
      if (!change) return;
      const live = w.scrollTop, before = this.rowH;   // the real position, not the last one seen: a wheel burst may be under way
      this.viewH = vh; this.headH = hh; if (h > 0 && (!before || Math.abs(h - before) > 0.5)) this.rowH = h;
      const to = rescaleTop(live, before, this.rowH);   // moves only when the row height itself changed
      if (to !== live) w.scrollTop = to;
      this.top = w.scrollTop;
      this.#redraw();
    }));
  }
}
/** @type {(o: any) => unknown} */
export const winTable = directive(WinTable);
