// A row that scrolls sideways (ui-pick-grid--row): the ordinary mouse wheel moves it. At either end the page scrolls on as usual.

/** How far the row moves for a wheel step; 0 = it cannot move that way (leave the event to the page). */
export function rowStep({ scrollLeft, scrollWidth, clientWidth }, deltaY) {
  const max = Math.max(0, scrollWidth - clientWidth);
  return Math.min(max, Math.max(0, scrollLeft + deltaY)) - scrollLeft;
}
/** @wheel handler for the row. */
export function wheelRow(e) {
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // the browser already scrolls sideways
  const row = /** @type {HTMLElement} */ (e.currentTarget), step = rowStep(row, e.deltaY);
  if (Math.abs(step) < 1) return;
  e.preventDefault(); row.scrollLeft += step;
}
