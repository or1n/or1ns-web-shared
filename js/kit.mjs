// Shared component kit: small, data-driven render functions used by every web app.
// Components take plain data and return HTML strings with every value escaped.
// One data source feeds both the table and the cards: CSS decides which one shows (see components.css).

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fmt = (n, d = 2) => (n == null || Number.isNaN(n) ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d }));

/** Badge: tone is one of good, warn, bad, info, muted, event. */
export const badge = (text, tone = "muted") => `<span class="badge badge--${esc(tone)}">${esc(text)}</span>`;

/** Button: variant is primary, ghost or danger; size sm is optional. */
export function button(label, { variant = "ghost", size = "", attrs = "", type = "button" } = {}) {
  const cls = ["btn", `btn--${variant}`, size ? `btn--${size}` : ""].filter(Boolean).join(" ");
  return `<button class="${cls}" type="${type}" ${attrs}>${esc(label)}</button>`;
}

/**
 * Data table + card list from the same data.
 * columns: [{ key, label, sort?: bool, cell: (row) => html, cls?: string, width?: string }]
 * sort: { key, dir } from the caller; rowKey: (row) => unique id; empty: text when no rows.
 */
export function dataView({ columns, rows, sort = null, rowKey, cardTitle, cardMeta = [], cardFoot = null, empty = "Nothing to show." }) {
  if (!rows.length) return { table: `<p class="empty">${esc(empty)}</p>`, cards: `<p class="empty">${esc(empty)}</p>` };

  const head = columns.map((c) => {
    const aria = sort && sort.key === c.key ? (sort.dir > 0 ? "ascending" : "descending") : "none";
    const sortAttr = c.sort ? ` data-sort="${esc(c.key)}" aria-sort="${aria}" tabindex="0"` : "";
    return `<th scope="col" class="${esc(c.cls || "")}"${sortAttr}${c.width ? ` style="width:${esc(c.width)}"` : ""}>${esc(c.label)}</th>`;
  }).join("");

  const body = rows.map((r) => {
    const cells = columns.map((c) => `<td class="${esc(c.cls || "")}"><div class="cell">${c.cell(r)}</div></td>`).join("");
    return `<tr data-id="${esc(rowKey(r))}">${cells}</tr>`;
  }).join("");

  const table = `<table><colgroup>${columns.map((c) => `<col${c.width ? ` style="width:${esc(c.width)}"` : ""}>`).join("")}</colgroup><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;

  const cards = rows.map((r) => `
    <article class="card-item" data-id="${esc(rowKey(r))}">
      <header class="card-item__head">${cardTitle(r)}</header>
      <dl class="card-item__meta">${cardMeta.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${m.cell(r)}</dd></div>`).join("")}</dl>
      ${cardFoot ? `<footer class="card-item__foot">${cardFoot(r)}</footer>` : ""}
    </article>`).join("");

  return { table, cards };
}

/** Write a dataView into a host element (the .data-host container). */
export function mountDataView(host, view) {
  host.innerHTML = `<div class="data-table">${view.table}</div><div class="data-cards">${view.cards}</div>`;
}

/** Sort helper: key -> accessor; numbers sort numerically, text with natural order. */
export function sortRows(rows, accessors, sort) {
  if (!sort || !sort.key || !accessors[sort.key]) return rows;
  const get = accessors[sort.key];
  return [...rows].sort((x, y) => {
    const a = get(x), b = get(y);
    const c = typeof a === "number" && typeof b === "number" ? a - b : String(a ?? "").localeCompare(String(b ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return c * sort.dir;
  });
}

/** Bind sorting on a table host. onSort(key) is called with the clicked key. */
export function bindSort(host, onSort) {
  host.addEventListener("click", (e) => {
    const th = e.target.closest("th[data-sort]");
    if (th) onSort(th.dataset.sort);
  });
  host.addEventListener("keydown", (e) => {
    const th = e.target.closest?.("th[data-sort]");
    if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSort(th.dataset.sort); }
  });
}
