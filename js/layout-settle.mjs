// Layout settle (T15): keeps a container's content invisible (but in place) until its layout has stopped changing, so a grid that arranges itself,
// tabs that show and hide hosts and late-filled cards never move VISIBLE content (cumulative layout shift stays near 0).
//   markup:  <main data-settle-hold> ... <nav data-settle-keep> ... </main>     (css in shared/design/layout.css hides the rest until data-settled)
//   settleLayout(el, { quietMs = 250, maxMs = 3000 })   sets data-settled on el after quietMs without a size or child change (and after fonts), at most maxMs
//   returns a function that settles at once.
/** @param {HTMLElement | null} el @param {{ quietMs?: number, maxMs?: number }} [o] */
export function settleLayout(el, { quietMs = 250, maxMs = 3000 } = {}) {
  if (!el) return () => {};
  let done = false, t = 0;
  /** @type {ResizeObserver | null} */ let ro = null;
  /** @type {MutationObserver | null} */ let mo = null;
  const finish = () => { if (done) return; done = true; clearTimeout(t); clearTimeout(cap); ro?.disconnect(); mo?.disconnect(); el.setAttribute("data-settled", ""); };
  const bump = () => { if (done) return; clearTimeout(t); t = window.setTimeout(finish, quietMs); };
  const cap = window.setTimeout(finish, maxMs);
  if (typeof ResizeObserver === "function") { ro = new ResizeObserver(bump); ro.observe(el); }
  if (typeof MutationObserver === "function") { mo = new MutationObserver(bump); mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "hidden", "class"] }); }
  (typeof document !== "undefined" && document.fonts?.ready ? document.fonts.ready : Promise.resolve()).then(bump, bump);
  bump();
  return finish;
}
