// Grouped table for any app: a tree of groups and items drawn as one table (lit-html templates).
// - Each top-level node is one <tbody>, so a group can be framed by a thin outline (items on their own are not).
// - A group's header row is a full row: the first cell has the toggle and the name; the other cells show the
//   group's own value for that column (for example the shared publisher, or the total size).
// - Column titles are buttons, so sorting works with a keyboard; each title has a tooltip.
// The app supplies the tree, the columns and two renderers; this module only arranges them.
//
// Node shape: { kind, id, name, subtitle?, why?, children? (container), item? or app? (leaf) }
import { html, sty } from "./view.mjs";
import { winTable } from "./table-window-view.mjs";
import { WINDOW_AT } from "./table-window.mjs";

const leafOf = (n) => n.item ?? n.app;

/** Rows to draw, in order: a container's children appear only when it is open. */
export function visibleRows(nodes, open, level = 0) {
  const rows = [];
  for (const n of nodes) {
    rows.push({ node: n, level });
    if (n.children && open.has(n.id)) rows.push(...visibleRows(n.children, open, level + 1));
  }
  return rows;
}

/**
 * The open/close control and the name, for the first cell of a group row. The arrow is one shape that CSS turns
 * a quarter when the group is open (components.css), with a hover and a pressed state. `extra` is a template or text after it.
 */
export function toggleView(node, open, extra = "") {
  return html`<button type="button" class="tt-toggle" data-toggle-node=${node.id} aria-expanded=${String(!!open)}
      title=${`${open ? "Close" : "Open"} this group`}>
      <span class="tt-chev" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M6 3.5 10.5 8 6 12.5"/></svg></span><span class="tt-name">${node.name}</span></button>${extra}`;
}

/** Header row: sortable titles with tooltips. */
function headView(columns, sort) {
  return columns.map((c) => {
    const aria = sort.column === c.key ? (sort.dir > 0 ? "ascending" : "descending") : "none";
    const tip = c.tip ? `${c.tip} Click to sort.` : `Sort by ${c.label}.`;
    return html`<th scope="col" class=${c.cls || ""} aria-sort=${aria} ${sty(`width:${c.width || "auto"}`)}>
      <button type="button" class="tt-sort" data-sort=${c.key} title=${tip}>${c.label}</button></th>`;
  });
}

/**
 * The whole table as a lit template.
 * tree, open (Set of open ids), columns [{ key, label, width, cls, tip }], sort { column, dir },
 * cell(column, item, { level }) and groupCell(column, node, { level, open }) return each cell's content (template or text).
 * wrapClass: extra classes on the scroll box, e.g. "table-wrap--page" (the titles stick to the page window, not to the box).
 * tableClass: extra table options, e.g. "sort-table--rows" (one-line icon-height rows) or "sort-table--sticky".
 * It is the shared table (table-wrap > sort-table, forms.css) with the tree rules of components.css (.tree-table) on top.
 * windowed (C5): from WINDOW_AT visible rows only the rows in view are in the page (one flat body, the group outlines are not drawn); false opts out, true forces it.
 */
/** @param {{ tree: any[], open: Set<any>, columns: any[], sort: any, cell: Function, groupCell: Function, label?: string, tableClass?: string, wrapClass?: string, windowed?: boolean }} o */
export function treeTableView({ tree, open, columns, sort, cell, groupCell, label = "Table", tableClass = "", wrapClass = "", windowed }) {
  const flat = tree.flatMap((top) => visibleRows([top], open));
  if (windowed === true || (windowed !== false && flat.length >= WINDOW_AT)) {
    const rowTpl = ({ node, level }) => {
      if (node.children) return html`<tr class=${`tt-row tt-row--group tt-level-${level}`} data-node=${node.id}>${columns.map((c) => html`<td class=${c.cls || ""}><div class="cell">${groupCell(c, node, { level, open: open.has(node.id) })}</div></td>`)}</tr>`;
      const item = leafOf(node);
      return html`<tr class=${`tt-row tt-row--item tt-level-${level}`} data-key=${item.key ?? node.id}>${columns.map((c) => html`<td class=${c.cls || ""}><div class="cell">${cell(c, item, { level })}</div></td>`)}</tr>`;
    };
    return winTable({ columns, rows: flat, rowTpl, appSort: true, wrapClass, label, tableClass: `tree-table${tableClass ? " " + tableClass : ""}`, filters: false, fit: false,
      headTpl: () => headView(columns, sort), colgroup: html`<colgroup>${columns.map((c) => html`<col ${sty(`width:${c.width || "auto"}`)}>`)}</colgroup>` });
  }
  const body = tree.map((top) => {
    const isGroup = !!top.children;
    const cls = `tt-block${isGroup ? " tt-block--group" : ""}${isGroup && open.has(top.id) ? " is-open" : ""}`;
    const rows = visibleRows([top], open).map(({ node, level }) => {
      if (node.children) {
        const isOpen = open.has(node.id);
        return html`<tr class=${`tt-row tt-row--group tt-level-${level}`} data-node=${node.id}>${columns.map((c) => html`<td class=${c.cls || ""}><div class="cell">${groupCell(c, node, { level, open: isOpen })}</div></td>`)}</tr>`;
      }
      const item = leafOf(node);
      return html`<tr class=${`tt-row tt-row--item tt-level-${level}`} data-key=${item.key ?? node.id}>${columns.map((c) => html`<td class=${c.cls || ""}><div class="cell">${cell(c, item, { level })}</div></td>`)}</tr>`;
    });
    return html`<tbody class=${cls} data-block=${top.id}>${rows}</tbody>`;
  });
  return html`<div class=${"table-wrap" + (wrapClass ? " " + wrapClass : "")}><table class=${`sort-table tree-table${tableClass ? " " + tableClass : ""}`} aria-label=${label}>
    <colgroup>${columns.map((c) => html`<col ${sty(`width:${c.width || "auto"}`)}>`)}</colgroup>
    <thead><tr>${headView(columns, sort)}</tr></thead>${body}</table></div>`;
}
