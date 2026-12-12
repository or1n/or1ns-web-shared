// Tooltips for every element with a title (or data-tip), drawn by the page instead of the browser:
// - hover: shown after a short pause (SHOW_MS); moving on to the next control shows its tooltip at once (warm-up);
// - keyboard: shown at once when a control gets the keyboard focus;
// - readable (WCAG 1.4.13): it stays while the pointer moves onto it, Esc closes it, and it never covers its control
//   (above it, or below when there is no room above);
// - out of the way: a click hides it until the pointer leaves, scrolling hides it, touch never shows it.
// The first time an element is pointed at, its title moves to data-tip, so the browser's own tooltip never doubles
// it, and screen readers keep the text as the element's description (aria-description), or as its name when the
// title was its only name.
// Usage: initTooltips() once; setTip(el, text) changes a tooltip later (the title attribute works too).

const SHOW_MS = 350;
const WARM_MS = 600;
const HIDE_MS = 120;
const GAP = 8;

let tip = null;
let current = null;
let suppressed = null;
/** @type {ReturnType<typeof setTimeout> | 0} */ let showTimer = 0;
/** @type {ReturnType<typeof setTimeout> | 0} */ let hideTimer = 0;
/** @type {ReturnType<typeof setInterval> | 0} */ let watchTimer = 0;
let warmUntil = 0;
let pointerX = null;

const isOpen = () => !!tip && (tip.matches?.(":popover-open") || (!tip.popover && !tip.hidden));

function tipEl() {
  if (tip) return tip;
  tip = document.createElement("div");
  tip.className = "tip";
  tip.id = "app-tip";
  tip.setAttribute("role", "tooltip");
  if (typeof tip.showPopover === "function") tip.popover = "manual";
  else tip.hidden = true;
  tip.addEventListener("pointerenter", () => clearTimeout(hideTimer));
  tip.addEventListener("pointerleave", (e) => { if (!current?.contains(e.relatedTarget)) scheduleHide(); });
  document.body.append(tip);
  return tip;
}

/** Sets an element's tooltip text, and keeps it available to screen readers. An empty text removes the tooltip. */
export function setTip(el, text) {
  if (!el) return;
  const t = String(text ?? "").trim();
  el.removeAttribute("title");
  if (!t) { delete el.dataset.tip; el.removeAttribute("aria-description"); return; }
  el.dataset.tip = t;
  const labelled = el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby");
  const name = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
  if (!name && !labelled) el.setAttribute("aria-label", t);
  else if (t !== name) el.setAttribute("aria-description", t);
  if (el === current && isOpen()) { tip.textContent = t; place(el); }
}

/** The element that carries a tooltip, for an event target. */
function triggerOf(node) {
  const el = node instanceof Element ? node.closest("[title], [data-tip]") : null;
  if (!el || (tip && (el === tip || tip.contains(el)))) return null;
  if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) return null;
  return el;
}

/** The open popover an element sits in, if any (older browsers without popovers have none). */
function openPopoverOf(el) {
  try { return el.closest("[popover]:popover-open"); } catch { return null; }
}

function textOf(el) {
  if (el.hasAttribute("title")) setTip(el, el.getAttribute("title"));
  return el.dataset.tip || "";
}

function place(el) {
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  // A wide element (a whole row, a long path) gets its tooltip where the pointer is, not at its middle.
  const wide = r.width > Math.max(240, w * 1.5);
  const anchorX = wide && pointerX != null ? Math.min(Math.max(pointerX, r.left + 12), r.right - 12) : r.left + r.width / 2;
  let side = "top";
  let top = r.top - h - GAP;
  if (top < 4) { side = "bottom"; top = r.bottom + GAP; }
  if (side === "bottom" && top + h > vh - 4) { side = "top"; top = Math.max(4, r.top - h - GAP); }
  const left = Math.max(8, Math.min(anchorX - w / 2, vw - w - 8));
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
  tip.dataset.side = side;
  tip.style.setProperty("--tip-x", `${Math.round(Math.min(Math.max(anchorX - left, 10), w - 10))}px`);
}

function open(el) {
  const text = textOf(el);
  if (!text || !el.isConnected) return;
  const t = tipEl();
  // Inside a modal dialog or an open popover, the tooltip must live there too, or it would be inert behind it.
  const host = el.closest("dialog[open]") || openPopoverOf(el) || document.body;
  if (isOpen()) closeTip();
  if (t.parentElement !== host) host.append(t);
  current = el;
  t.textContent = text;
  t.classList.remove("is-shown");
  t.style.left = "0px";
  t.style.top = "0px";
  if (t.popover) t.showPopover(); else t.hidden = false;
  place(el);
  requestAnimationFrame(() => t.classList.add("is-shown"));
  clearInterval(watchTimer);
  // The page redraws parts of itself; a tooltip whose element is gone closes.
  watchTimer = setInterval(() => { if (!current?.isConnected) hide(); }, 300);
}

function closeTip() {
  if (!tip) return;
  tip.classList.remove("is-shown");
  if (tip.popover) { if (tip.matches(":popover-open")) tip.hidePopover(); } else tip.hidden = true;
}

function show(el, now = false) {
  clearTimeout(showTimer);
  clearTimeout(hideTimer);
  if (el === current && isOpen()) return;
  const delay = now || Date.now() < warmUntil ? 0 : SHOW_MS;
  showTimer = setTimeout(() => open(el), delay);
}

function scheduleHide() {
  clearTimeout(showTimer);
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, HIDE_MS);
}

/** Closes the tooltip now. */
export function hide() {
  clearTimeout(showTimer);
  clearTimeout(hideTimer);
  clearInterval(watchTimer);
  if (isOpen()) warmUntil = Date.now() + WARM_MS;
  current = null;
  closeTip();
}

let started = false;

/** Starts the tooltips for the whole page. Safe to call more than once. */
export function initTooltips() {
  if (started || typeof document === "undefined") return;
  started = true;
  document.addEventListener("pointermove", (e) => { pointerX = e.clientX; }, { passive: true });
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    if (tip && tip.contains(e.target)) { clearTimeout(hideTimer); return; }
    const el = triggerOf(e.target);
    if (!el) { if (current) scheduleHide(); return; }
    if (el === suppressed) return;
    pointerX = e.clientX;
    show(el);
  });
  document.addEventListener("pointerout", (e) => {
    const el = triggerOf(e.target);
    if (!el) return;
    const to = /** @type {Node | null} */ (e.relatedTarget);
    if (to && (el.contains(to) || tip?.contains(to))) return;
    if (el === suppressed) suppressed = null;
    scheduleHide();
  });
  // A click means the control was understood: hide its tooltip until the pointer leaves it.
  document.addEventListener("pointerdown", (e) => {
    if (tip && tip.contains(e.target)) return;
    suppressed = triggerOf(e.target);
    hide();
  }, true);
  document.addEventListener("focusin", (e) => {
    const el = triggerOf(e.target);
    if (el && /** @type {Element} */ (e.target).matches(":focus-visible")) show(el, true);
  });
  document.addEventListener("focusout", (e) => { if (current && current.contains(e.target)) hide(); });
  // Esc closes the tooltip first (and only the tooltip); a second Esc reaches the dialog or menu behind it.
  // Any other key except Tab (typing, Enter) means the control is in use: the tooltip gets out of the way.
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { hide(); e.preventDefault(); e.stopPropagation(); }
    else if (e.key !== "Tab" && e.key !== "Shift") { suppressed = current; hide(); }
  }, true);
  addEventListener("scroll", () => { if (current) hide(); }, { capture: true, passive: true });
  addEventListener("resize", () => { if (current) hide(); });
  addEventListener("blur", () => hide());
}
