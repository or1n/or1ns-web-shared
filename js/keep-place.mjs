// Keeps the control you just changed at the same spot on screen while the page redraws around it
// (content above it may grow or shrink). keepPlace(async () => redraw()) — the control is found again by its id or name.
export async function keepPlace(redraw, el = document.activeElement) {
  const key = el && el !== document.body ? (el.id ? "#" + CSS.escape(el.id) : el.name ? `[name="${CSS.escape(el.name)}"]` : null) : null;
  const top = key ? el.getBoundingClientRect().top : null;
  const r = await redraw();
  if (key) {
    const again = () => { const n = document.querySelector(key); if (!n) return; const d = n.getBoundingClientRect().top - top; if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: "instant" }); };
    again(); requestAnimationFrame(again); setTimeout(again, 400);   // late parts (comparisons) can still move it
  }
  return r;
}
