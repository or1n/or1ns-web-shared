// Keeps the control you just changed at the same spot on screen while the page redraws around it
// (content above it may grow or shrink). keepPlace(async () => redraw()) — the control is found again by its id or name.
// A − / + stepper button counts as its number box. The spot is held while late parts finish (a comparison that loads after
// the redraw), for up to 4 seconds, and let go as soon as you scroll or click yourself.
/** @param {() => unknown} redraw @param {any} [el] */
export async function keepPlace(redraw, el = document.activeElement) {
  if (el?.closest?.(".stepper")) el = el.closest(".stepper").querySelector("input") || el;
  const key = el && el !== document.body ? (el.id ? "#" + CSS.escape(el.id) : el.name ? `[name="${CSS.escape(el.name)}"]` : null) : null;
  const top = key ? el.getBoundingClientRect().top : null;
  const r = await redraw();
  if (key) {
    let done = false;
    const EV = ["wheel", "touchmove", "keydown", "pointerdown"];
    const again = () => { if (done) return; const n = document.querySelector(key); if (!n) return; const d = n.getBoundingClientRect().top - top; if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: "instant" }); };
    const ro = new ResizeObserver(again);
    const stop = () => { if (done) return; done = true; ro.disconnect(); for (const t of EV) removeEventListener(t, stop, true); };
    ro.observe(document.body);
    for (const t of EV) addEventListener(t, stop, { capture: true, passive: true });
    again(); requestAnimationFrame(again); setTimeout(stop, 4000);
  }
  return r;
}
