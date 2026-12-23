// Pure helpers for a first-run setup: a stand-in picture for a preview that has nothing to show yet, and which step comes next.
// The stand-in is plain shapes with names, no game art: it only says where things usually sit so a layout can be placed before sharing.

/** Regions as fractions of the picture: [label, x, y, w, h]. */
export const SAMPLE_REGIONS = [["Minimap", 0.01, 0.02, 0.18, 0.2], ["Buffs", 0.72, 0.02, 0.27, 0.08], ["HP, MP, EXP", 0.3, 0.9, 0.4, 0.08]];

/** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {Array<[string, number, number, number, number]>} [regions] */
export function drawSample(ctx, w, h, regions = /** @type {any} */ (SAMPLE_REGIONS)) {
  ctx.fillStyle = "#1c2733"; ctx.fillRect(0, 0, w, h);
  ctx.font = `${Math.max(10, Math.round(h / 36))}px sans-serif`; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  for (const [label, x, y, rw, rh] of regions) {
    ctx.fillStyle = "#2b3a4a"; ctx.fillRect(x * w, y * h, rw * w, rh * h);
    ctx.fillStyle = "#c4d0dc"; ctx.fillText(label, (x + rw / 2) * w, (y + rh / 2) * h);
  }
  // the note sits in the bottom right corner, out of the way of what gets placed
  const line = Math.max(10, Math.round(h / 36)) * 1.35, edge = Math.round(w * 0.012);
  ctx.fillStyle = "#c4d0dc"; ctx.textAlign = "right";
  ["Sample picture:", "share the game to see yours"].forEach((t, i) => ctx.fillText(t, w - edge, h - edge - line * (1.5 - i)));
}

/** Index of the first step that is not done, or -1 when all are. @param {{ done: boolean }[]} steps */
export const nextStep = (steps) => steps.findIndex((s) => !s.done);
