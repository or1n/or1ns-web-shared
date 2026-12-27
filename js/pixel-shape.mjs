// Cuts a picture down to its own shape: what is transparent, or a plate colour reached from the edge, is removed, and a 1 px outline is drawn
// round what is left, so the corners stay stepped pixels and no square box remains. Pure (RGBA in, RGBA out). MWatch: Services/PixelShape.cs.

/** @param {Uint8ClampedArray | Uint8Array} rgba @param {number} w @param {number} h @param {{ plates?: number[][], tolerance?: number, outline?: number[], minKeep?: number }} [o]
 *  plates: background colours flooded away from the edge (transparent pixels always are). Returns a new RGBA array, or the input when too little would be left. */
export function shapePicture(rgba, w, h, { plates = [], tolerance = 24, outline = [38, 42, 52], minKeep = 0.3 } = {}) {
  const gone = new Uint8Array(w * h), stack = [];
  const plate = (i) => rgba[i * 4 + 3] < 8 || plates.some((c) => Math.abs(rgba[i * 4] - c[0]) + Math.abs(rgba[i * 4 + 1] - c[1]) + Math.abs(rgba[i * 4 + 2] - c[2]) <= tolerance);
  const seed = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (!gone[i] && plate(i)) { gone[i] = 1; stack.push(x, y); } };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  while (stack.length) { const y = stack.pop(), x = stack.pop(); seed(x - 1, y); seed(x + 1, y); seed(x, y - 1); seed(x, y + 1); }
  let kept = 0; for (let i = 0; i < w * h; i++) if (!gone[i]) kept++;
  if (kept < w * h * minKeep) return rgba;
  const out = new Uint8ClampedArray(rgba), body = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !gone[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!gone[i]) continue;
    let edge = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && body(x + dx, y + dy)) edge = true;
    out.set(edge ? [outline[0], outline[1], outline[2], 255] : [0, 0, 0, 0], i * 4);
  }
  return out;
}
