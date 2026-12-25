// Sortable column headers for small tables whose rows are already in the page (big or server-paged tables sort on the server).
//   const sort = { key: "date", dir: -1 };
//   sortHead({ key: "date", label: "Date", sort, num: false, onSort: (next) => { Object.assign(sort, next); draw(); } })
//   sortRows(rows, sort, (row, key) => row[key])
import { html, nothing } from "./view.mjs";

/** The sort after clicking a column: same column flips; a new one starts ascending for text, descending for numbers and dates. Pure. */
export const nextSort = (sort, key, first = 1) => ({ key, dir: sort.key === key ? -sort.dir : first });

/** A sorted copy; empty values go last, text compares naturally ("2" before "10"). Pure. */
export function sortRows(rows, sort, value = (r, k) => r[k]) {
  if (!sort.key) return rows;
  const empty = (v) => v === null || v === undefined || v === "";
  return [...rows].sort((a, b) => {
    const x = value(a, sort.key), y = value(b, sort.key);
    if (empty(x) || empty(y)) return Number(empty(x)) - Number(empty(y));
    return sort.dir * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }));
  });
}

/** @param {{ key: string, label: any, sort: { key: string, dir: number }, num?: boolean, first?: number, onSort: (next: { key: string, dir: number }) => void }} o */
export function sortHead({ key, label, sort, num = false, first, onSort }) {
  const on = sort.key === key;
  return html`<th scope="col" class=${num ? "num" : ""} aria-sort=${on ? (sort.dir > 0 ? "ascending" : "descending") : nothing}>
    <button type="button" class="tt-sort" @click=${() => onSort(nextSort(sort, key, first ?? (num ? -1 : 1)))}>${label}${on ? (sort.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
}
