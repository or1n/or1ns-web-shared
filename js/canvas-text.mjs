// Sharp canvas lettering with its own effects: a real font drawn at the final size, with a dark outline, a drop shadow and a glow that
// can each be turned on. y is the top of the capitals / digits and size is their height, so it lines up with picture glyphs.
const CAP = 0.73;   // height of a digit in ems (Noto Sans and Segoe UI)
const font = (o) => `${o.weight ?? 700} ${o.size / CAP}px ${o.family ? `"${o.family}", ` : ""}"Segoe UI", sans-serif`;

/** Width of the text at these options, without the effects. squeeze < 1 makes the letters narrower. */
export function measureFxText(ctx, text, o) {
  ctx.save?.(); ctx.font = font(o);
  const w = ctx.measureText?.(text)?.width ?? text.length * (o.size / CAP) * 0.58;
  ctx.restore?.();
  return (w + Math.max(0, text.length - 1) * (o.track ?? 0)) * (o.squeeze ?? 1);
}

/**
 * Draws text with its left edge at x and the top of its digits at y. o = { size, color, family?, weight?, track?, squeeze?,
 * outline?: colour | null, shadow?: boolean, glow?: colour | null }. Returns the width.
 */
export function drawFxText(ctx, text, x, y, o) {
  const width = measureFxText(ctx, text, o), k = ctx.getTransform?.()?.a || 1, size = o.size, track = o.track ?? 0, squeeze = o.squeeze ?? 1;
  ctx.save();
  ctx.font = font(o); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
  ctx.translate(Math.round(x * k) / k, Math.round((y + size) * k) / k); if (squeeze !== 1) ctx.scale(squeeze, 1);
  const letters = (paint) => {
    if (!track) { paint(text, 0); return; }
    let at = 0; for (const c of text) { paint(c, at); at += (ctx.measureText?.(c)?.width ?? (size / CAP) * 0.58) + track; }
  };
  const body = (color) => {
    if (o.outline) { ctx.lineWidth = size * 0.3; ctx.strokeStyle = o.outline; letters((c, at) => ctx.strokeText(c, at, 0)); }
    ctx.fillStyle = color; letters((c, at) => ctx.fillText(c, at, 0));
  };
  if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = size * 0.8 * k; body(o.color); body(o.color); }
  if (o.shadow) { ctx.shadowColor = "rgba(0, 0, 0, 0.85)"; ctx.shadowBlur = size * 0.28 * k; ctx.shadowOffsetY = size * 0.2 * k; body(o.color); }
  ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; body(o.color);
  ctx.restore();
  return width;
}
