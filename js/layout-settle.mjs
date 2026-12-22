// Layout settle (T15): keeps a container's content invisible (but in place) until its layout has stopped changing, so a grid that arranges itself,
// tabs that show and hide hosts and late-filled cards never move VISIBLE content (cumulative layout shift stays near 0).
//   markup:  <main data-settle-hold> ... <nav data-settle-keep> ... </main>     (css in shared/design/layout.css hides the rest until data-settled)
//   settleLayout(el, { quietMs = 120, maxMs = 1500, packedEvent = "bento-packed" })
//     The quiet clock only starts once the shared bento grid reported its first pack (the explicit `bento-packed` event from bento-layout.mjs, or the
//     bento-packed class already there); after that data-settled is set after quietMs (<= 150) without a size or child change, and after the fonts.
//     maxMs is the hard cap. Pass packedEvent: "" for a container with no bento grid: the quiet clock then starts at once.
//     Fix the causes first (reserve sizes, final hidden state in markup): the hold is only the safety net, so keep quietMs short.
//   returns a function that settles at once.
/** @param {HTMLElement | null} el @param {{ quietMs?: number, maxMs?: number, packedEvent?: string }} [o] */
export function settleLayout(el, { quietMs = 120, maxMs = 1500, packedEvent = "bento-packed" } = {}) {
  if (!el) return () => {};
  quietMs = Math.min(150, quietMs);
  let done = false, t = 0, packed = !packedEvent || !!el.classList?.contains?.("bento-packed");
  /** @type {ResizeObserver | null} */ let ro = null;
  /** @type {MutationObserver | null} */ let mo = null;
  const finish = () => { if (done) return; done = true; clearTimeout(t); clearTimeout(cap); ro?.disconnect(); mo?.disconnect(); el.removeEventListener?.(packedEvent, onPacked); el.setAttribute("data-settled", ""); };
  const bump = () => { if (done || !packed) return; clearTimeout(t); t = window.setTimeout(finish, quietMs); };
  const onPacked = () => { packed = true; bump(); };
  const cap = window.setTimeout(finish, maxMs);
  if (packedEvent && !packed) el.addEventListener?.(packedEvent, onPacked, { once: true });
  if (typeof ResizeObserver === "function") { ro = new ResizeObserver(bump); ro.observe(el); }
  if (typeof MutationObserver === "function") { mo = new MutationObserver(bump); mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "hidden", "class"] }); }
  (typeof document !== "undefined" && document.fonts?.ready ? document.fonts.ready : Promise.resolve()).then(bump, bump);
  bump();
  return finish;
}
