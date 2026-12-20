// Sorting and filter choices for every shared table (table-view.mjs tableView()). No page needed.

/** The value a column sorts by for one row. */
export const valueOf = (c, r) => (c.value ? c.value(r) : r[c.key]);

/** The sort value as text (what each cell carries in data-v, so the page can sort again without redrawing). */
export const sortText = (c, r) => { const v = valueOf(c, r); return v == null || typeof v === "object" ? "" : String(v); };

/** Rows in the order of sort = { key, dir: 1 | -1 }. Empty values always go last; numbers compare as numbers, text naturally. */
export function sortRows(columns, rows, sort) {
  const col = columns.find((c) => c.key === sort?.key);
  if (!col) return rows;
  const dir = sort?.dir ?? 1;
  return [...rows].sort((a, b) => {
    const x = valueOf(col, a), y = valueOf(col, b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir;
  });
}

/**
 * Columns that get a pick list: text columns with 2 to 15 repeating values (class, town, kind…), only for 8+ rows.
 * @returns {{ index: number, label: string, values: string[] }[]}
 */
export function pickLists(columns, rows) {
  if (rows.length < 8) return [];
  const out = [];
  columns.forEach((c, index) => {
    if (c.num) return;
    const values = [...new Set(rows.map((r) => sortText(c, r)).filter(Boolean))];
    if (values.length >= 2 && values.length <= 15 && values.length < rows.length) out.push({ index, label: c.label, values: values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) });
  });
  return out;
}

/** Rows that match a text (any column's value) and pick-list choices [[columnIndex, value]]; used by windowed tables, which cannot hide DOM rows. */
export function filterRows(columns, rows, q = "", picks = []) {
  const needle = String(q).trim().toLowerCase();
  if (!needle && !picks.length) return rows;
  return rows.filter((r) => (!needle || columns.some((c) => sortText(c, r).toLowerCase().includes(needle))) && picks.every(([i, v]) => sortText(columns[i], r) === v));
}
