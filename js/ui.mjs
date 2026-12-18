// Shared UI helpers used by every web app: theme toggle, tabs, menus, range controls, escaping.
import { getPref, setPref } from "./suite-prefs.mjs";
import { html, render } from "./view.mjs";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Light/dark toggle. Remembers the choice per app under key. The button says what a click does next. */
/** @param {{ button?: HTMLElement | null, icon?: HTMLElement | null, key?: string }} o */
export function initTheme({ button, icon, key = "theme" }) {
  const apply = (t) => {
    document.documentElement.dataset.theme = t;
    if (icon) icon.textContent = t === "dark" ? "☾" : "☀";
    if (button) {
      const next = t === "dark" ? "Switch to light mode" : "Switch to dark mode";
      button.setAttribute("aria-label", next);
      button.removeAttribute("title");
      button.dataset.tip = `${next} (now ${t})`;
    }
    try { localStorage.setItem(key, t); } catch { /* storage blocked */ }
    if (getPref("theme") !== t) setPref("theme", t);      // the same choice in every app of the suite
  };
  apply(getPref("theme"));
  addEventListener("suite:prefs", () => { if (getPref("theme") !== document.documentElement.dataset.theme || icon) apply(getPref("theme")); });
  button?.addEventListener("click", () => apply(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
}

/**
 * Tabs: each button has data-view. onSelect(view, button) runs on click, and on the arrow keys, Home and End
 * (the ARIA tabs pattern: one tab stop for the whole row, the arrows move between tabs).
 */
export function initTabs(nav, onSelect) {
  const tabs = () => [...nav.querySelectorAll(".tab")];
  const choose = (b) => { mark(nav, b.dataset.view); onSelect(b.dataset.view, b); };
  nav.addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (b) choose(b);
  });
  nav.addEventListener("keydown", (e) => {
    const list = tabs();
    const i = list.indexOf(e.target.closest(".tab"));
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const b = list[(next + list.length) % list.length];
    b.focus();
    choose(b);
  });
  const list = tabs();
  mark(nav, (list.find((t) => t.getAttribute("aria-selected") === "true") || list[0])?.dataset.view);
}

/** Marks the tab for `view` as selected (or none, for a view without a tab, such as one opened by a button). */
function mark(nav, view) {
  const list = [...nav.querySelectorAll(".tab")];
  const any = list.some((t) => t.dataset.view === view);
  list.forEach((t, i) => {
    const on = t.dataset.view === view;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", String(on));
    // One tab stop: the selected tab, or the first one when no tab is selected.
    t.tabIndex = on || (!any && i === 0) ? 0 : -1;
  });
}

/** Marks the tab for `view` as selected (or none, for a view without a tab, such as one opened by a button). */
export function selectTab(nav, view) { mark(nav, view); }

/** The arrow of a collapsible panel (components.css .panel), as markup for a <summary>. */
export const CHEV = `<span class="chev" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M6 3.5 10.5 8 6 12.5"/></svg></span>`;

/**
 * Collapsible panels: buttons and fields in a panel's head (.panel__tools) work without opening or closing the panel,
 * and a panel remembers whether it was open (per page, under its id) for the next visit.
 */
export function initPanels(key = "panels") {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch { /* storage blocked */ }
  for (const p of document.querySelectorAll("details.panel[id]")) if (p.id in saved) /** @type {HTMLDetailsElement} */ (p).open = saved[p.id];
  document.addEventListener("click", (e) => {
    if (/** @type {Element} */ (e.target).closest(".panel__tools") && /** @type {Element} */ (e.target).closest("summary")) e.preventDefault();
  }, true);
  document.addEventListener("toggle", (e) => {
    const p = e.target;
    if (!/** @type {Element} */ (p).matches?.("details.panel[id]")) return;
    saved[/** @type {Element} */ (p).id] = /** @type {HTMLDetailsElement} */ (p).open;
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* storage blocked */ }
  }, true);
}

/**
 * Menus made of <details class="menu"><summary>…</summary><div class="menu__list">…</div></details>:
 * they close on Esc (the focus goes back to the button), on a click outside, and after an item is chosen.
 */
export function initMenus(root = document) {
  const openMenus = () => [...root.querySelectorAll("details.menu[open]")];
  document.addEventListener("click", (e) => {
    for (const m of openMenus()) {
      if (!m.contains(/** @type {Node} */ (e.target))) /** @type {HTMLDetailsElement} */ (m).open = false;
      else if (/** @type {Element} */ (e.target).closest(".menu__list button, .menu__list a")) { /** @type {HTMLDetailsElement} */ (m).open = false; m.querySelector("summary")?.focus(); }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const m = openMenus().find((x) => x.contains(document.activeElement)) || openMenus()[0];
    if (m) { /** @type {HTMLDetailsElement} */ (m).open = false; m.querySelector("summary")?.focus(); }
  });
}

/**
 * One-row range control: a slider with a number box that floats above the thumb while you use it.
 * rangeControl(host, { id, label, min, max, step, value, unit, onChange }) -> { set(v), get value }
 */
export function rangeControl(host, { id, label, min, max, step, value, unit = "", onChange }) {
  const wrap = document.createElement("div");
  wrap.className = "rc";
  render(html`
    <div class="rc__head">
      <span class="rc__label" id=${id + "-label"}>${label}</span>
      <span class="rc__readout" aria-hidden="true"></span>
    </div>
    <div class="rc__track">
      <input id=${id} class="rc__slider" type="range" min=${min} max=${max} step=${step} .value=${String(value)} aria-labelledby=${id + "-label"}>
      <div class="rc__bubble" hidden>
        <input class="rc__num" type="number" min=${min} max=${max} step=${step} .value=${String(value)} aria-label=${label + " exact value"}>
        <span class="rc__unit">${unit}</span>
      </div>
    </div>`, wrap);
  host.appendChild(wrap);
  const slider = wrap.querySelector(".rc__slider");
  const num = wrap.querySelector(".rc__num");
  const bubble = wrap.querySelector(".rc__bubble");
  const readout = wrap.querySelector(".rc__readout");
  let editing = false;

  const place = () => { /** @type {HTMLElement} */ (bubble).style.left = `${((Number(/** @type {HTMLInputElement} */ (slider).value) - min) / (max - min || 1)) * 100}%`; };
  const show = () => { /** @type {HTMLElement} */ (bubble).hidden = false; place(); };
  const hide = () => { if (!editing) /** @type {HTMLElement} */ (bubble).hidden = true; };
  // Stable layout (mandatory): the readout always shows the same number of decimals and keeps the width
  // of its longest value, so moving the slider never changes the size of anything around it.
  const decimals = (String(step).split(".")[1] || "").length;
  const fmtVal = (v) => `${Number(v).toFixed(decimals)}${unit ? " " + unit : ""}`;
  /** @type {HTMLElement} */ (readout).style.minWidth = `${Math.max(fmtVal(min).length, fmtVal(max).length)}ch`;
  const paint = () => { readout.textContent = fmtVal(/** @type {HTMLInputElement} */ (slider).value); };
  const apply = (v) => {
    const n = Math.min(max, Math.max(min, Number(v)));
    if (!Number.isFinite(n)) return;
    /** @type {HTMLInputElement} */ (slider).value = String(n); /** @type {HTMLInputElement} */ (num).value = String(n); paint(); place(); onChange(n);
  };

  // While dragging, the page keeps at least its current height: results that shrink cannot pull
  // the page (and the slider under the pointer) up. Released when the pointer lets go.
  const hold = () => { document.body.style.minHeight = `${document.body.scrollHeight}px`; };
  const release = () => { document.body.style.minHeight = ""; };
  slider.addEventListener("pointerdown", hold);
  slider.addEventListener("pointerup", release);
  slider.addEventListener("pointercancel", release);
  slider.addEventListener("pointerdown", show);
  slider.addEventListener("focus", show);
  slider.addEventListener("input", () => { apply(/** @type {HTMLInputElement} */ (slider).value); show(); });
  slider.addEventListener("blur", hide);
  slider.addEventListener("pointerup", () => setTimeout(hide, 900));
  num.addEventListener("focus", () => { editing = true; });
  num.addEventListener("blur", () => { editing = false; apply(/** @type {HTMLInputElement} */ (num).value); hide(); });
  num.addEventListener("keydown", (e) => {
    if (/** @type {KeyboardEvent} */ (e).key === "Enter") { apply(/** @type {HTMLInputElement} */ (num).value); /** @type {HTMLElement} */ (num).blur(); }
    if (/** @type {KeyboardEvent} */ (e).key === "Escape") { /** @type {HTMLInputElement} */ (num).value = /** @type {HTMLInputElement} */ (slider).value; /** @type {HTMLElement} */ (num).blur(); }
  });
  paint();
  return { get value() { return Number(/** @type {HTMLInputElement} */ (slider).value); }, set(v) { apply(v); } };
}

/** Header position switch: cycles top → left → right → top and remembers the choice. Needs a .frame[data-nav]. */
export function initNavSwitch(button, frame = document.querySelector(".frame"), key = "msclassic.nav") {
  if (!button || !frame) return;
  const names = { top: "Top bar", left: "Left menu", right: "Right menu" };
  const order = ["top", "left", "right"];
  const apply = (v) => {
    const cur = order.includes(v) ? v : "top";
    /** @type {HTMLElement} */ (frame).dataset.nav = cur;
    button.textContent = `Menu: ${names[cur]}`;
    button.setAttribute("aria-label", `Header position: ${names[cur]}. Click to change.`);
    button.title = "Change where the menu sits: top, left or right";
  };
  let saved = "top";
  try { saved = localStorage.getItem(key) || "top"; } catch { /* storage blocked */ }
  apply(saved);
  button.addEventListener("click", () => {
    const next = order[(order.indexOf(/** @type {HTMLElement} */ (frame).dataset.nav || "top") + 1) % order.length];
    apply(next);
    try { localStorage.setItem(key, next); } catch { /* not saved */ }
  });
}
