// Grouped table for any app: a tree of groups and items drawn as one table.
// - Each top-level node is one <tbody>, so a group can be framed by a thin outline (items on their own are not).
// - A group's header row is a full row: the first cell has the toggle and the name; the other cells show the
//   group's own value for that column (for example the shared publisher, or the total size).
// - Column titles are buttons, so sorting works with a keyboard; each title has a tooltip.
// The app supplies the tree, the columns and two renderers; this module only arranges them.
//
// Node shape: { kind, id, name, subtitle?, why?, children? (container), item? or app? (leaf) }
import { esc } from "./kit.mjs";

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
 * a quarter when the group is open (components.css), with a hover and a pressed state.
 */
export function toggleHtml(node, open, extra = "") {
  return `<button type="button" class="tt-toggle" data-toggle-node="${esc(node.id)}" aria-expanded="${open}"
      title="${open ? "Close" : "Open"} this group">
      <span class="tt-chev" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M6 3.5 10.5 8 6 12.5"/></svg></span><span class="tt-name">${esc(node.name)}</span></button>${extra}`;
}

/** Header row: sortable titles with tooltips. */
function headHtml(columns, sort) {
  return columns.map((c) => {
    const aria = sort.column === c.key ? (sort.dir > 0 ? "ascending" : "descending") : "none";
    const tip = c.tip ? `${c.tip} Click to sort.` : `Sort by ${c.label}.`;
    return `<th scope="col" class="${esc(c.cls || "")}" aria-sort="${aria}" style="width:${esc(c.width || "auto")}">
      <button type="button" class="tt-sort" data-sort="${esc(c.key)}" title="${esc(tip)}">${esc(c.label)}</button></th>`;
  }).join("");
}

/**
 * The whole table.
 * tree, open (Set of open ids), columns [{ key, label, width, cls, tip }], sort { column, dir },
 * cell(column, item, { level }) and groupCell(column, node, { level, open }) return each cell's HTML.
 * tableClass: extra table options, e.g. "sort-table--rows" (one-line icon-height rows) or "sort-table--sticky".
 * It is the shared table (table-wrap > sort-table, forms.css) with the tree rules of components.css (.tree-table) on top.
 */
export function treeTableHtml({ tree, open, columns, sort, cell, groupCell, label = "Table", tableClass = "" }) {
  const body = tree.map((top) => {
    const isGroup = !!top.children;
    const cls = `tt-block${isGroup ? " tt-block--group" : ""}${isGroup && open.has(top.id) ? " is-open" : ""}`;
    const rows = visibleRows([top], open).map(({ node, level }) => {
      if (node.children) {
        const isOpen = open.has(node.id);
        const cells = columns.map((c) => `<td class="${esc(c.cls || "")}"><div class="cell">${groupCell(c, node, { level, open: isOpen })}</div></td>`).join("");
        return `<tr class="tt-row tt-row--group tt-level-${level}" data-node="${esc(node.id)}">${cells}</tr>`;
      }
      const item = leafOf(node);
      const cells = columns.map((c) => `<td class="${esc(c.cls || "")}"><div class="cell">${cell(c, item, { level })}</div></td>`).join("");
      return `<tr class="tt-row tt-row--item tt-level-${level}" data-key="${esc(item.key ?? node.id)}">${cells}</tr>`;
    }).join("");
    return `<tbody class="${cls}" data-block="${esc(top.id)}">${rows}</tbody>`;
  }).join("");
  return `<div class="table-wrap"><table class="sort-table tree-table${tableClass ? " " + esc(tableClass) : ""}" aria-label="${esc(label)}">
    <colgroup>${columns.map((c) => `<col style="width:${esc(c.width || "auto")}">`).join("")}</colgroup>
    <thead><tr>${headHtml(columns, sort)}</tr></thead>${body}</table></div>`;
}
