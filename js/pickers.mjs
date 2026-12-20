// Page-drawn drop-downs and date pickers.
//
// The browser draws a native <select> list and an <input type="date"> calendar itself, above the page,
// with the system cursor. A theme cursor (cursor.mjs) can never be in front of those, so the page draws
// its own. The native element stays in the DOM and keeps the value: forms, `select.value`, `name`,
// `data-*` and change/input listeners all work as before.
//
//   import { initPickers } from "/shared/js/pickers.mjs";
//   initPickers();               // every <select> and date field, now and later (cursor.mjs calls this)
//   enhanceSelect(selectEl);     // one element
//   enhanceDate(inputEl);
//
// Opt out per element with data-native (e.g. <select data-native>). Multi-selects are left native.
// Styles: components.css (.pick-btn, .pick-pop, .pick-opt, .cal).

import { html, render } from "./view.mjs";
const DONE = new WeakSet();
let openPop = null;

const hostOf = (el) => el.closest("dialog[open]") || el.closest("[popover]:popover-open") || document.body;

function closePop() {
  if (!openPop) return;
  const { pop, owner } = openPop;
  openPop = null;
  try { pop.hidePopover?.(); } catch {}
  pop.remove();
  owner.setAttribute("aria-expanded", "false");
}

function showPop(pop, owner) {
  closePop();
  pop.popover = "manual";
  hostOf(owner).append(pop);
  if (typeof pop.showPopover === "function") pop.showPopover();
  // Below the control, or above it when there is no room.
  const r = owner.getBoundingClientRect();
  const vh = document.documentElement.clientHeight, vw = document.documentElement.clientWidth;
  pop.style.minWidth = `${Math.round(r.width)}px`;
  const h = pop.offsetHeight, w = pop.offsetWidth;
  const below = r.bottom + 4 + h <= vh - 4 || r.top < h + 8;
  pop.style.top = `${Math.round(below ? Math.min(r.bottom + 4, vh - h - 4) : r.top - h - 4)}px`;
  pop.style.left = `${Math.round(Math.max(4, Math.min(r.left, vw - w - 4)))}px`;
  owner.setAttribute("aria-expanded", "true");
  openPop = { pop, owner };
}

const fire = (el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };

/** Keep the page control in step with the native one: label, hidden, disabled, programmatic value. */
function mirror(native, btn, render) {
  const sync = () => {
    btn.hidden = native.hidden;
    btn.disabled = native.disabled;
    for (const a of ["title", "aria-label"]) { const v = native.getAttribute(a); if (v != null) btn.setAttribute(a, v); }
    render();
  };
  const proto = Object.getPrototypeOf(native);
  for (const prop of ["value", "selectedIndex", "valueAsDate"]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop) || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, prop);
    if (!d?.set || !(prop in native)) continue;
    Object.defineProperty(native, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); render(); } });
  }
  new MutationObserver(sync).observe(native, { attributes: true, childList: true, subtree: true, characterData: true });
  native.addEventListener("change", render);
  sync();
}

// ---- Drop-down ------------------------------------------------------------------------------

export function enhanceSelect(select) {
  if (DONE.has(select) || select.multiple || select.hasAttribute("data-native")) return;
  DONE.add(select);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `${select.className} pick-btn`.trim();
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  const label = document.createElement("span");
  label.className = "pick-btn__label";
  btn.append(label);
  select.classList.add("pick-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.after(btn);
  // A <label for> pointing at the select now focuses the button.
  if (select.id) document.querySelectorAll(`label[for="${CSS.escape(select.id)}"]`).forEach((l) => l.addEventListener("click", (e) => { e.preventDefault(); btn.focus(); }));

  // the button's name holds the visible text too (WCAG 2.5.3, e.g. "Preset: Default"), not only the native control's aria-label
  const render = () => { label.textContent = select.selectedOptions[0]?.textContent.trim() || " "; const n = select.getAttribute("aria-label"), t = label.textContent.trim(); if (n && t) btn.setAttribute("aria-label", `${n}: ${t}`); };
  mirror(select, btn, render);

  const open = () => {
    const pop = document.createElement("div");
    pop.className = "pick-pop";
    pop.setAttribute("role", "listbox");
    const opts = [...select.options];
    opts.forEach((o, i) => {
      if (o.hidden) return;
      const d = document.createElement("div");
      d.className = "pick-opt";
      d.setAttribute("role", "option");
      d.dataset.i = String(i);
      d.textContent = o.textContent.trim();
      if (o.disabled) d.setAttribute("aria-disabled", "true");
      if (i === select.selectedIndex) { d.setAttribute("aria-selected", "true"); d.classList.add("is-active"); }
      pop.append(d);
    });
    pop.addEventListener("pointerdown", (e) => e.preventDefault());   // keep focus on the button
    pop.addEventListener("click", (e) => { const d = /** @type {Element} */ (e.target).closest(".pick-opt"); if (d && d.getAttribute("aria-disabled") !== "true") choose(+/** @type {HTMLElement} */ (d).dataset.i); });
    pop.addEventListener("pointermove", (e) => { const d = /** @type {Element} */ (e.target).closest(".pick-opt"); if (d) activate(d); });
    showPop(pop, btn);
    pop.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  };
  const items = () => [...(openPop?.pop.querySelectorAll('.pick-opt:not([aria-disabled="true"])') || [])];
  const activate = (d) => { openPop?.pop.querySelectorAll(".is-active").forEach((x) => x.classList.remove("is-active")); d.classList.add("is-active"); d.scrollIntoView({ block: "nearest" }); };
  const choose = (i) => {
    closePop();
    if (i !== select.selectedIndex) { select.selectedIndex = i; fire(select); }
    btn.focus();
  };
  btn.addEventListener("click", () => (openPop?.owner === btn ? closePop() : open()));
  btn.addEventListener("keydown", (e) => {
    const isOpen = openPop?.owner === btn;
    if (!isOpen && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); return; }
    if (!isOpen) return;
    const list = items(), cur = list.indexOf(openPop.pop.querySelector(".is-active"));
    const go = (n) => { e.preventDefault(); if (list.length) activate(list[Math.max(0, Math.min(list.length - 1, n))]); };
    if (e.key === "ArrowDown") go(cur + 1);
    else if (e.key === "ArrowUp") go(cur - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const a = list[cur]; if (a) choose(+a.dataset.i); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); }
    else if (e.key === "Tab") closePop();
    else if (e.key.length === 1) { const k = e.key.toLowerCase(); const hit = list.find((d) => d.textContent.toLowerCase().startsWith(k)); if (hit) activate(hit); }
  });
}

// ---- Date picker ----------------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function enhanceDate(input) {
  if (DONE.has(input) || input.type !== "date" || input.hasAttribute("data-native")) return;
  DONE.add(input);
  input.classList.add("pick-date");   // hides the native calendar button (CSS)
  input.addEventListener("keydown", (e) => { if ((e.altKey && e.key === "ArrowDown") || e.key === "F4") { e.preventDefault(); openCal(); } });
  input.addEventListener("click", (e) => { e.preventDefault(); });   // no native calendar on click
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pick-cal-btn";
  btn.title = "Choose a date";
  btn.setAttribute("aria-label", "Choose a date");
  btn.setAttribute("aria-haspopup", "dialog");
  render(html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1h1.5v2h5V1H12v2h2v12H2V3h2zm-.5 5v7.5h9V6z"/></svg>`, btn);
  input.after(btn);
  mirror(input, btn, () => { btn.hidden = input.hidden; });

  const openCal = () => {
    const cur = input.value ? new Date(`${input.value}T00:00`) : new Date();
    let y = cur.getFullYear(), m = cur.getMonth();
    const pop = document.createElement("div");
    pop.className = "pick-pop cal";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Choose a date");
    const draw = () => {
      const first = new Date(y, m, 1), start = (first.getDay() + 6) % 7;   // weeks start on Monday
      const days = new Date(y, m + 1, 0).getDate();
      const today = iso(new Date());
      const cells = [];
      for (let i = 0; i < start; i++) cells.push(html`<span></span>`);
      for (let d = 1; d <= days; d++) {
        const v = `${y}-${pad(m + 1)}-${pad(d)}`;
        const off = (input.min && v < input.min) || (input.max && v > input.max);
        cells.push(html`<button type="button" class=${"cal__day" + (v === input.value ? " is-selected" : "") + (v === today ? " is-today" : "")} data-v=${v} ?disabled=${!!off}>${d}</button>`);
      }
      render(html`<div class="cal__head"><button type="button" class="cal__nav" data-nav="-1" aria-label="Previous month">‹</button>
        <span class="cal__title">${first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <button type="button" class="cal__nav" data-nav="1" aria-label="Next month">›</button></div>
        <div class="cal__grid">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => html`<span class="cal__dow">${d}</span>`)}${cells}</div>
        <div class="cal__foot"><button type="button" class="cal__today" data-v=${today}>Today</button></div>`, pop);
    };
    draw();
    pop.addEventListener("click", (e) => {
      const nav = /** @type {Element} */ (e.target).closest("[data-nav]");
      if (nav) { m += +/** @type {HTMLElement} */ (nav).dataset.nav; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); return; }
      const day = /** @type {Element} */ (e.target).closest("[data-v]");
      if (day && !/** @type {HTMLButtonElement} */ (day).disabled) { closePop(); if (input.value !== /** @type {HTMLElement} */ (day).dataset.v) { input.value = /** @type {HTMLElement} */ (day).dataset.v; fire(input); } input.focus(); }
    });
    pop.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); input.focus(); } });
    showPop(pop, btn);
    /** @type {HTMLElement} */ ((pop.querySelector(".is-selected") || pop.querySelector(".is-today") || pop.querySelector(".cal__day")))?.focus();
  };
  btn.addEventListener("click", () => (openPop?.owner === btn ? closePop() : openCal()));
}

// ---- All of them ------------------------------------------------------------------------------

let started = false;
export function initPickers(root = document) {
  const scan = (node) => node.querySelectorAll?.('select, input[type="date"]').forEach((el) => (el.tagName === "SELECT" ? enhanceSelect(el) : enhanceDate(el)));
  scan(root);
  if (started) return;
  started = true;
  // Tables and dialogs are redrawn: enhance new controls as they appear.
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (/** @type {Element} */ (n).matches('select, input[type="date"]')) scan(n.parentElement); else scan(n); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("pointerdown", (e) => { if (openPop && !openPop.pop.contains(e.target) && !openPop.owner.contains(e.target)) closePop(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && openPop) { e.stopPropagation(); closePop(); } }, true);
  addEventListener("resize", closePop);
  document.addEventListener("scroll", (e) => { if (openPop && !openPop.pop.contains(e.target)) closePop(); }, true);
}
