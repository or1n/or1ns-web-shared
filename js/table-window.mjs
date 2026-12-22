// Windowed ("virtual") rows for big tables: the maths, with no page needed (table-view.mjs draws it).
// Only the rows in view plus a few extra (overscan) are in the DOM; two spacer rows stand in for the rest, so the scroll bar,
// the sticky header and the row positions stay exactly as if every row were there (no layout jump).

/** From this many rows tableView() windows by itself (windowed: false opts out, windowed: true forces it). */
export const WINDOW_AT = 150;

/** How many extra rows to draw above and below: at least `base`, and half a screen, so a fast mouse-wheel burst never outruns the drawn rows (no blank flash, no catch-up jump). */
export function overscanFor(viewH, rowH, base = 8) { return rowH > 0 && viewH > 0 ? Math.max(base, Math.ceil(viewH / rowH / 2)) : base; }

/** The scrollTop after the row height changed from oldH to newH: the same first row stays in view, whole pixels, never moves when the height did not change. */
export function rescaleTop(scrollTop, oldH, newH) { return oldH > 0 && newH > 0 && Math.abs(newH - oldH) > 0.5 ? Math.round((scrollTop / oldH) * newH) : scrollTop; }

/**
 * Which rows to draw and how much space stands in for the others.
 * start is rounded down to an even number so the zebra stripes (nth-child) never flip while scrolling.
 * @param {{ count: number, rowH: number, scrollTop: number, viewH: number, overscan?: number }} o
 * @returns {{ start: number, end: number, padTop: number, padBottom: number }}
 */
export function windowRange({ count, rowH, scrollTop, viewH, overscan = 8 }) {
  if (count <= 0 || !(rowH > 0)) return { start: 0, end: 0, padTop: 0, padBottom: 0 };
  const first = Math.max(0, Math.min(count - 1, Math.floor(scrollTop / rowH)));
  let start = Math.max(0, first - overscan); start -= start % 2;
  const end = Math.min(count, Math.ceil((scrollTop + viewH) / rowH) + overscan);
  return { start, end: Math.max(end, Math.min(count, start + 1)), padTop: start * rowH, padBottom: (count - Math.max(end, Math.min(count, start + 1))) * rowH };
}

/**
 * The body as a list of pieces, top to bottom: { pad: px } for empty space, { i } for a row. A pinned row (the one with focus, so
 * scrolling it out of view does not lose the keyboard place) stays in the list even when it is outside the window.
 * @param {{ start: number, end: number, count: number, rowH: number }} w @param {number | null} [pin]
 * @returns {({ pad: number } | { i: number })[]}
 */
export function layoutPieces({ start, end, count, rowH }, pin = null) {
  /** @type {({ pad: number } | { i: number })[]} */ const out = [];
  const rows = () => { for (let i = start; i < end; i++) out.push({ i }); };
  if (pin != null && pin >= 0 && pin < start) {
    out.push({ pad: pin * rowH }, { i: pin }, { pad: (start - pin - 1) * rowH }); rows(); out.push({ pad: (count - end) * rowH });
  } else if (pin != null && pin >= end && pin < count) {
    out.push({ pad: start * rowH }); rows(); out.push({ pad: (pin - end) * rowH }, { i: pin }, { pad: (count - pin - 1) * rowH });
  } else { out.push({ pad: start * rowH }); rows(); out.push({ pad: (count - end) * rowH }); }
  return out.filter((p) => !("pad" in p) || p.pad > 0);
}

/**
 * Where the arrow keys go. Returns the new row index, or null when the key is not one of ours.
 * @param {string} key @param {number} i current row @param {number} count @param {number} page rows per screen
 */
export function moveRow(key, i, count, page) {
  const last = count - 1;
  switch (key) {
    case "ArrowDown": return Math.min(last, i + 1);
    case "ArrowUp": return Math.max(0, i - 1);
    case "PageDown": return Math.min(last, i + Math.max(1, page - 1));
    case "PageUp": return Math.max(0, i - Math.max(1, page - 1));
    case "Home": return 0;
    case "End": return last;
    default: return null;
  }
}

/** The scrollTop that brings row i fully into view with the least movement (header height keeps the sticky header from covering it). */
export function scrollToRow(i, { rowH, scrollTop, viewH, headH = 0 }) {
  const top = i * rowH, bottom = top + rowH;
  if (top < scrollTop) return top;                       // the sticky header sits above the first row, rows start at headH
  if (bottom > scrollTop + viewH - headH) return bottom - (viewH - headH);
  return scrollTop;
}

/** Row numbers in [start, end) that are not loaded yet (server paged lists: rows.length < total). */
export function missingRange(start, end, loaded) {
  if (end <= loaded) return null;
  return { start: Math.max(start, loaded), end };
}
