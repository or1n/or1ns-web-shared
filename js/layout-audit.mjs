// Pure helpers of the responsive layout audit (shared/layout-web-apps-shared.md, scripts/layout-audit.snippet.js).
// The snippet measures in a browser; these functions turn measurements into a verdict and are tested in node.

/** Two boxes overlap when they share more than `tol` px on both axes and neither contains the other. */
export function overlapCount(rects, tol = 2) {
  const nest = (x, y) => x.left <= y.left + 1 && x.right >= y.right - 1 && x.top <= y.top + 1 && x.bottom >= y.bottom - 1;
  let n = 0;
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (nest(a, b) || nest(b, a)) continue;
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > Math.max(tol, 4) && h > tol) n++;
  }
  return n;
}

/** Characters per line of a paragraph: its width divided by the average glyph width (measured on a sample). */
export function charsPerLine(boxWidth, avgGlyphWidth, textLength) {
  if (!(avgGlyphWidth > 0)) return 0;
  return Math.min(textLength, Math.round(boxWidth / avgGlyphWidth));
}

/** Pass/fail of one audit row. cap = page cap in px (frame-max 1920 plus both 40 px gutters). Returns a list of failures. */
export function judgeRow(row, { cap = 2000, maxChars = 90, tol = 2 } = {}) {
  const fails = [];
  if (row.hScroll) fails.push("horizontal scroll");
  if (row.overlaps > 0) fails.push(`${row.overlaps} overlaps`);
  if (row.proseChars > maxChars) fails.push(`prose ${row.proseChars} > ${maxChars} chars`);
  if (row.content > cap + tol) fails.push(`content ${row.content} > cap ${cap}`);
  return fails;
}
