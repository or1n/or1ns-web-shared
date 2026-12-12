// Shared component kit: small, data-driven render functions used by every web app.
// Components take plain data and return HTML strings with every value escaped.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fmt = (n, d = 2) => (n == null || Number.isNaN(n) ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d }));

/** Badge: tone is one of good, warn, bad, info, muted, event. */
export const badge = (text, tone = "muted") => `<span class="badge badge--${esc(tone)}">${esc(text)}</span>`;

/** Button: variant is primary, ghost or danger; size sm is optional. */
export function button(label, { variant = "ghost", size = "", attrs = "", type = "button" } = {}) {
  const cls = ["btn", `btn--${variant}`, size ? `btn--${size}` : ""].filter(Boolean).join(" ");
  return `<button class="${cls}" type="${type}" ${attrs}>${esc(label)}</button>`;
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
