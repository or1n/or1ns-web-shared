// Sprite cursors for any app: the page draws the cursor, so animated ones play (browsers cannot play .ani cursors).
// Opt-in per app; nothing changes for an app that does not call it.
//
//   import { initCursor } from "/shared/js/cursor.mjs";
//   initCursor();                                   // "maplestory", the default theme
//   initCursor({ theme: "maplestory", slower: 3 }); // options below
//   initCursor({ theme: "system" });                // keep the system cursor (same as not calling it)
//
// Themes live in /shared/design/cursors/<theme>/frames/cursors.json: for each state, its frames
// { src, w, h, ox, oy, ms } where (ox, oy) is the hotspot. Add a theme by adding a folder; see the shared README.
//
// States (the MapleStory theme has all of them; a theme without one falls back to "point"):
//   point, clickable, press, pickup, hold, scroll_v, scroll_h, arrows_v, arrows_h, house, busy
// Text fields keep the text cursor. Touch screens and pens keep the system cursor.
// Styles: components.css (.sprite-cursor, html.has-sprite-cursor).

import { setUiPref } from "./ui-cookie.mjs";
import { initPickers } from "./pickers.mjs";

/** The game cursor a suite uses: only MSClassic has one (Personal and Monoframe keep the system cursor). */
export const suiteCursor = (suite) => ((suite || "msclassic") === "msclassic" ? "maplestory" : null);

const THEMES = {
  maplestory: new URL("../design/cursors/maplestory/frames/", import.meta.url),
  system: null,
};

/** @typedef {{ clickable: string, drag: string, text: string, lock: string, linkOut: string, scrollBox: string, scale: number, slower: number, clickMinMs: number, scrollHoldMs: number, halfSteps?: boolean, step?: number, theme?: string, base?: string, pickers?: boolean }} CursorOptions */
/** @type {CursorOptions} */
const DEFAULTS = {
  clickable: 'a[href], button, label[for], label:has(> input[type="file"]), select, summary, [role="tab"], [role="button"], [data-info], [draggable="true"], input[type="checkbox"], input[type="radio"], input[type="file"]',
  drag: 'input[type="range"]',
  text: 'input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="file"]), textarea, [contenteditable="true"]',
  lock: ':disabled, [aria-disabled="true"]',
  linkOut: 'a[target="_blank"]',
  scrollBox: ".table-wrap, .data-table, .tt-wrap",
  scale: 2,      // game pixels drawn 2× (see pixelScale: never below 1×, steps of 0.5×, whole steps preferred)
  slower: 3,     // game frame delays × this: on a page they read as hurried otherwise
  clickMinMs: 110,
  scrollHoldMs: 260,
};

let started = false;
/** @type {{ o: CursorOptions, redraw: () => void } | null} */
let live = null;   // { o, redraw } once the cursor runs
const KEY = "cursor-scale";

function savedScale() {
  try { const v = Number(localStorage.getItem(KEY)); return v > 0 ? v : null; } catch { return null; }
}

/** The cursor's current scale (also before it starts: the saved choice or 2). */
export function cursorScale() { return live?.o.scale ?? savedScale() ?? DEFAULTS.scale; }

/** Change the cursor size now and remember it for this browser (whole steps unless halfSteps). */
export function setCursorScale(value) {
  const s = pixelScale(value, { half: live?.o.halfSteps, step: live?.o.step ?? 0.1 });
  try { localStorage.setItem(KEY, String(s)); } catch {}
  try { setUiPref("cursor", s); } catch {}
  if (live) { live.o.scale = s; live.redraw(); }
  return s;
}

/**
 * Bind an <input type="range"> as the cursor-size control, e.g. `min` 1, `max` 3, `step` 0.1 (10 % steps).
 * Optional `output` shows the size as a percentage.
 */
export function bindCursorSize(input, output) {
  if (!input) return;
  const show = (s) => { input.value = s; if (output) output.textContent = `${Math.round(s * 100)}%`; input.title = `Cursor size: ${Math.round(s * 100)}%`; };
  show(cursorScale());
  input.addEventListener("input", () => show(setCursorScale(input.value)));
}

/**
 * Pixel-art scale rule for every app: never below 1× (100 %), only in steps of 0.5×,
 * and whole steps (1×, 2×, 3×) unless `half: true`, because 1.5× distorts single pixels.
 */
/** @param {number} [value] @param {{ half?: boolean, step?: number }} [o] */
export function pixelScale(value = 1, { half = false, step } = {}) {
  const s = step || (half ? 0.5 : 1);
  return Math.max(1, +(Math.round((Number(value) || 1) / s) * s).toFixed(2));
}

/** Whole scales keep hard pixels; in-between scales are smoothed (anti-aliased) so pixels don't come out uneven. */
export const renderingFor = (scale) => (Number.isInteger(scale) ? "pixelated" : "auto");

/** @param {Partial<CursorOptions>} [options] */
export async function initCursor(options = {}) {
  const o = { ...DEFAULTS, ...options };
  o.scale = pixelScale(savedScale() ?? o.scale, { half: o.halfSteps, step: o.step ?? 0.1 });
  const theme = o.theme ?? "maplestory";
  const BASE = o.base ? new URL(o.base, location.href) : THEMES[theme];
  if (!BASE || started || !matchMedia("(pointer: fine)").matches) return false;
  // One request each for the frame list and the packed sheet (sheet.png: all frames in one image, cached for a year via ?v=).
  let meta, sheetMeta = null;
  try {
    const [m, s] = await Promise.all([fetch(new URL("cursors.json", BASE)).then((r) => r.json()), fetch(new URL("../sheet.json", BASE)).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
    meta = m; sheetMeta = s && s.at && s.w ? s : null;
  } catch { return false; }
  const want = ["point", "clickable", "press", "pickup", "hold", "scroll_v", "scroll_h", "arrows_v", "arrows_h", "house", "busy"];
  const cursors = {};
  for (const name of want) if (meta[name]) cursors[name] = meta[name];
  if (!cursors.point) return false;
  started = true;

  // Sheet mode: decode the one image once; if it fails, fall back to the single frames below.
  let sheetUrl = "";
  if (sheetMeta && o.base === undefined) {
    sheetUrl = new URL("../sheet.png?v=" + encodeURIComponent(sheetMeta.v || ""), BASE).href;
    const ok = await new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = sheetUrl; });
    if (!ok || Object.values(cursors).some((c) => c.frames.some((f) => !sheetMeta.at[f.src]))) sheetUrl = "";
  }
  // Preload every frame, so a state change never shows a blank cursor.
  if (!sheetUrl) await Promise.all(Object.values(cursors).flatMap((c) => c.frames.map((f) => new Promise((res) => {
    f.url = new URL(f.src, BASE).href;
    const img = new Image();
    img.onload = img.onerror = res;
    img.src = f.url;
  }))));

  const el = document.createElement("div");
  el.className = "sprite-cursor";
  el.setAttribute("aria-hidden", "true");
  const img = document.createElement("img");
  img.alt = "";
  img.draggable = false;
  el.appendChild(img);
  const box = document.createElement("div");   // sheet mode: one background image, moved with background-position
  if (sheetUrl) { img.hidden = true; box.style.backgroundImage = `url("${sheetUrl}")`; box.style.backgroundRepeat = "no-repeat"; el.appendChild(box); }
  document.body.appendChild(el);
  // Moving the element (into or out of a dialog) closes its popover, which hides it: every move goes through here.
  const moveTo = (h) => { if (el.parentNode !== h) h.appendChild(el); if (el.popover && !el.matches(":popover-open")) { try { el.showPopover(); } catch {} } };
  // Always in front (mandatory): the cursor lives in the browser's top layer, and goes back on top
  // whenever a dialog, menu, tooltip or picker opens there after it.
  if (typeof el.showPopover === "function") {
    el.popover = "manual";
    const raise = () => { try { if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); } catch {} };
    raise();
    document.addEventListener("toggle", (e) => { if (e.target !== el && e.newState === "open") raise(); }, true);
    new MutationObserver((list) => { if (list.some((m) => m.target !== el && /** @type {HTMLDetailsElement} */ (m.target).open)) raise(); })
      .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
  }
  // Native drop-downs and date pickers are drawn by the system above every page element, so the
  // page draws its own instead (pickers.mjs), and the theme cursor stays visible over them.
  if (o.pickers !== false) initPickers();
  document.documentElement.dataset.cursor = theme;
  // The system cursor is hidden ONLY while the sprite is really drawn (see syncNative); every other time it is back.
  const root = document.documentElement;
  const syncNative = () => root.classList.toggle("has-sprite-cursor", shown && !el.hidden && (sheetUrl || img.complete !== false) && !spriteBroken);
  let spriteBroken = false;
  img.addEventListener("error", () => { spriteBroken = true; syncNative(); });
  img.addEventListener("load", () => { spriteBroken = false; });

  let x = -100, y = -100, shown = false;
  const hideSprite = () => { shown = false; el.hidden = true; syncNative(); };
  /** @type {ReturnType<typeof setTimeout> | 0} */ let timer = 0;
  let name = "", step = 0, once = null;
  let pressed = false, pressedAt = 0, releaseTimer = /** @type {ReturnType<typeof setTimeout> | 0} */ (0);
  let dragKind = "";
  let scrolling = "", scrollTimer = /** @type {ReturnType<typeof setTimeout> | 0} */ (0);
  let over = null, lastEvent = null;

  const place = () => {
    const c = cursors[name];
    const f = c.frames[step % c.frames.length];
    el.style.transform = `translate3d(${x - f.ox * o.scale}px, ${y - f.oy * o.scale}px, 0)`;
  };
  live = { o, redraw: () => { if (name) showFrame(); } };
  const showFrame = () => {
    const c = cursors[name];
    const f = c.frames[step % c.frames.length];
    if (sheetUrl) {
      const [sx, sy] = sheetMeta.at[f.src];
      box.style.width = f.w * o.scale + "px"; box.style.height = f.h * o.scale + "px";
      box.style.backgroundSize = `${sheetMeta.w * o.scale}px ${sheetMeta.h * o.scale}px`;
      box.style.backgroundPosition = `${-sx * o.scale}px ${-sy * o.scale}px`;
      box.style.imageRendering = renderingFor(o.scale);
    } else {
      img.src = f.url;
      img.width = f.w * o.scale;
      img.height = f.h * o.scale;
      img.style.imageRendering = renderingFor(o.scale);
    }
    place();
    clearTimeout(timer);
    if (c.frames.length < 2) return;
    if (once && step >= c.frames.length - 1) { const next = once; once = null; timer = setTimeout(() => setState(next, true), (f.ms || 100) * o.slower); return; }
    timer = setTimeout(() => { step++; showFrame(); }, (f.ms || 100) * o.slower);
  };
  const setState = (next, force = false) => {
    if (!cursors[next]) next = "point";
    if (next === name && !force) return;
    name = next; step = 0;
    showFrame();
  };

  // asked on every mouse move: the page is searched at most a few times a second (the observer below asks again at once)
  let busy = false, busyAt = -Infinity;
  const busyNow = () => {
    if (performance.now() - busyAt > 200) { busyAt = performance.now(); busy = document.documentElement.hasAttribute("data-loading") || !!document.querySelector('[aria-busy="true"]'); }
    return busy;
  };
  const scrollbarAt = (e) => {
    const de = document.documentElement;
    if (e.clientX >= de.clientWidth) return "v";
    if (e.clientY >= de.clientHeight) return "h";
    const box = e.target?.closest?.(o.scrollBox);
    if (box && box.scrollWidth > box.clientWidth) {
      const r = box.getBoundingClientRect();
      if (e.clientY >= r.top + box.clientTop + box.clientHeight) return "h";
    }
    return "";
  };

  const decide = () => {
    const t = over;
    const inText = !!t?.closest?.(o.text);
    el.hidden = !shown || inText;
    syncNative();
    if (inText) return;
    if (dragKind === "slider") return name === "pickup" && once ? undefined : setState("hold");
    if (dragKind === "scrollbar-v") return setState("scroll_v");
    if (dragKind === "scrollbar-h") return setState("scroll_h");
    if (scrolling) return setState(scrolling === "h" ? "scroll_h" : "scroll_v");
    if (pressed) return setState("press");
    el.classList.toggle("is-unavailable", !!t?.closest?.(o.lock) && !pressed);
    if (busyNow()) return setState("busy");
    if (t?.closest?.(o.lock)) return setState("point");
    if (t?.closest?.(o.drag)) return setState("pickup");
    const bar = lastEvent ? scrollbarAt(lastEvent) : "";
    if (bar) return setState(bar === "h" ? "arrows_h" : "arrows_v");
    if (t?.closest?.(o.linkOut)) return setState("house");
    if (t?.closest?.(o.clickable)) return setState("clickable");
    setState("point");
  };

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") { hideSprite(); return; }
    x = e.clientX; y = e.clientY; over = e.target; shown = true; lastEvent = e;
    // a dialog that closed may still hold the cursor (it then stays invisible): move it back out
    const ph = el.parentNode; moveTo(!el.isConnected || (/** @type {Element} */ (ph)?.tagName === "DIALOG" && !/** @type {HTMLDetailsElement} */ (ph).open) ? host() : /** @type {HTMLElement} */ (ph));
    decide();
    place();
  }, { passive: true });

  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    pressed = true; pressedAt = performance.now(); clearTimeout(releaseTimer);
    over = e.target; lastEvent = e;
    const bar = scrollbarAt(e);
    if (/** @type {Element} */ (e.target).closest?.(o.drag)) {
      dragKind = "slider";
      name = "pickup"; step = 1; once = "hold";
      el.hidden = false; showFrame();
      return;
    }
    dragKind = bar ? `scrollbar-${bar}` : "";
    decide();
  }, true);

  const release = () => {
    const wait = Math.max(0, o.clickMinMs - (performance.now() - pressedAt));
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => { pressed = false; dragKind = ""; once = null; decide(); }, wait);
  };
  document.addEventListener("pointerup", release, true);
  document.addEventListener("pointercancel", release, true);
  // a native drag (HTML drag and drop) swallows pointerup: end the press when it ends
  document.addEventListener("dragend", release, true);
  document.addEventListener("drop", release, true);
  window.addEventListener("blur", () => { pressed = false; dragKind = ""; once = null; hideSprite(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pressed = false; dragKind = ""; once = null; hideSprite(); } });
  document.addEventListener("pointercancel", hideSprite, true);
  document.addEventListener("mouseleave", hideSprite);
  window.addEventListener("pagehide", hideSprite);

  document.addEventListener("wheel", (e) => {
    scrolling = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) ? "h" : "v";
    decide();
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { scrolling = ""; decide(); }, o.scrollHoldMs);
  }, { passive: true });
  // during a native drag the page gets dragover instead of pointermove: keep the cursor following
  document.addEventListener("dragover", (e) => { x = e.clientX; y = e.clientY; place(); }, { passive: true });

  document.documentElement.addEventListener("pointerleave", hideSprite);
  document.addEventListener("pointerover", (e) => { over = e.target; if (shown) decide(); }, { passive: true });

  // A modal dialog sits in the browser's top layer: the cursor moves into it while it is open.
  const host = () => [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  new MutationObserver(() => {
    moveTo(host());
    busyAt = -Infinity;
    if (shown) decide();
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["aria-busy", "aria-disabled", "disabled", "data-loading", "open"] });

  // also when a dialog closes without its open attribute being seen (close() from script)
  document.addEventListener("close", () => { moveTo(host()); if (shown) decide(); }, true);

  el.hidden = true;
  syncNative();
  setState("point");
  return true;
}

/** The pots app's old name for it. */
export const initMapleCursor = (options) => initCursor({ theme: "maplestory", ...options });
