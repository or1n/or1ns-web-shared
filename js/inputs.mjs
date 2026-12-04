// The shared controls layer. Every app gets it through shell.mjs (startControls), nothing to call per app:
//   number inputs  -> − / + steppers
//   select         -> a styled dropdown (the real select stays, hidden, and keeps working: value, change events, options rebuilt by the app)
//   range          -> a slider with a filled track and a live value
//   mouse wheel    -> over any dropdown, stepper or slider the wheel changes the value (Ctrl+wheel still zooms the page)
// New content is picked up by a MutationObserver, so apps that redraw parts of the page need no extra calls.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fire = (el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
const clampStep = (inp, dir) => {
  const step = Number(inp.step) || 1, v = Number(inp.value) || 0;
  const min = inp.min !== "" ? Number(inp.min) : -Infinity, max = inp.max !== "" ? Number(inp.max) : Infinity;
  inp.value = String(Math.round(Math.min(max, Math.max(min, v + dir * step)) * 1e6) / 1e6); fire(inp);
};

function enhanceNumber(inp) {
  inp.dataset.enhanced = "1";
  const wrap = document.createElement("span"); wrap.className = "stepper";
  const mk = (txt, dir, label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.setAttribute("aria-label", label); b.tabIndex = -1; b.addEventListener("click", () => clampStep(inp, dir)); return b; };
  inp.replaceWith(wrap); wrap.append(mk("−", -1, "Decrease"), inp, mk("+", 1, "Increase"));
}

let openDd = null;
const closeDd = () => { if (openDd) { openDd.list.remove(); openDd.btn.setAttribute("aria-expanded", "false"); openDd = null; } };
function enhanceSelect(sel) {
  sel.dataset.enhanced = "1";
  const dd = document.createElement("span"); dd.className = "dd"; if (sel.disabled) dd.classList.add("is-disabled");
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "dd__btn"; btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
  if (sel.getAttribute("aria-label")) btn.setAttribute("aria-label", sel.getAttribute("aria-label"));
  dd.append(btn); sel.after(dd); sel.classList.add("dd-native"); sel.tabIndex = -1;
  const label = () => { const o = sel.selectedOptions[0]; btn.innerHTML = `<span class="dd__text">${esc(o ? o.textContent : "")}</span><span class="dd__chev" aria-hidden="true"></span>`; };
  label();
  // apps set .value directly and rebuild options: keep the button in step with both
  const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(sel, "value", { get() { return d.get.call(sel); }, set(v) { d.set.call(sel, v); label(); }, configurable: true });
  new MutationObserver(() => { label(); dd.classList.toggle("is-disabled", sel.disabled); btn.disabled = sel.disabled; }).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true });
  sel.addEventListener("change", label);
  btn.disabled = sel.disabled;
  const choose = (i) => { if (i < 0 || i >= sel.options.length || sel.selectedIndex === i) return; sel.selectedIndex = i; label(); fire(sel); };
  const open = () => {
    closeDd();
    const list = document.createElement("ul"); list.className = "dd__list"; list.setAttribute("role", "listbox");
    list.innerHTML = [...sel.options].map((o, i) => `<li role="option" data-i="${i}" class="dd__opt${o.selected ? " is-on" : ""}${o.disabled ? " is-off" : ""}" aria-selected="${o.selected}">${esc(o.textContent)}</li>`).join("");
    document.body.append(list);
    const r = btn.getBoundingClientRect(), below = innerHeight - r.bottom, up = below < 220 && r.top > below;
    Object.assign(list.style, { minWidth: r.width + "px", left: Math.min(r.left, innerWidth - 8 - Math.max(r.width, 160)) + "px", [up ? "bottom" : "top"]: (up ? innerHeight - r.top + 4 : r.bottom + 4) + "px", maxHeight: Math.max(160, (up ? r.top : below) - 16) + "px" });
    btn.setAttribute("aria-expanded", "true"); openDd = { list, btn };
    list.querySelector(".is-on")?.scrollIntoView({ block: "nearest" });
    list.addEventListener("mousedown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li && !li.classList.contains("is-off")) { choose(Number(li.dataset.i)); closeDd(); btn.focus(); } });
  };
  btn.addEventListener("click", () => (openDd?.btn === btn ? closeDd() : open()));
  btn.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); if (openDd?.btn === btn) { const items = [...openDd.list.children], cur = items.findIndex((x) => x.classList.contains("is-on")); const n = Math.min(items.length - 1, Math.max(0, cur + step)); items.forEach((x, i) => x.classList.toggle("is-on", i === n)); items[n].scrollIntoView({ block: "nearest" }); } else choose(sel.selectedIndex + step); }
    else if ((e.key === "Enter" || e.key === " ") && openDd?.btn === btn) { e.preventDefault(); const on = openDd.list.querySelector(".is-on"); if (on) choose(Number(on.dataset.i)); closeDd(); }
    else if (e.key === "Escape") closeDd();
  });
}

function enhanceRange(r) {
  r.dataset.enhanced = "1";
  const paint = () => { const min = Number(r.min) || 0, max = Number(r.max) || 100; r.style.setProperty("--fill", ((Number(r.value) - min) / ((max - min) || 1)) * 100 + "%"); };
  paint(); r.addEventListener("input", paint);
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(r, "value", { get() { return d.get.call(r); }, set(v) { d.set.call(r, v); paint(); }, configurable: true });
}

/** Enhance everything inside root (safe to call again). */
export function enhanceInputs(root = document) {
  root.querySelectorAll('input[type="number"]:not([data-enhanced]):not(.sc-in)').forEach(enhanceNumber);
  root.querySelectorAll("select:not([data-enhanced]):not([multiple]):not([size]):not(.native)").forEach(enhanceSelect);
  root.querySelectorAll('input[type="range"]:not([data-enhanced])').forEach(enhanceRange);
}

// ---- wheel over a control changes it; Ctrl+wheel keeps zooming ----
function onWheel(e) {
  if (e.ctrlKey || e.defaultPrevented) return;
  const dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0; if (!dir) return;
  const dd = e.target.closest?.(".dd"), st = e.target.closest?.(".stepper"), rg = e.target.closest?.('input[type="range"]');
  if (dd && !dd.classList.contains("is-disabled")) {
    const sel = dd.previousElementSibling; if (!sel?.matches?.("select")) return;
    const i = sel.selectedIndex + dir, o = sel.options[i]; if (!o) { e.preventDefault(); return; }
    e.preventDefault(); sel.selectedIndex = i; fire(sel);
  } else if (st) { const inp = st.querySelector("input"); if (inp && !inp.disabled) { e.preventDefault(); clampStep(inp, -dir); } }
  else if (rg && !rg.disabled) { e.preventDefault(); const step = Number(rg.step) || 1; rg.value = String(Number(rg.value) - dir * step); fire(rg); }
}

let started = false;
/** Called once by the shell: enhances the page now and whatever is drawn later. */
export function startControls() {
  if (started) return; started = true;
  enhanceInputs(document);
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; enhanceInputs(document); }); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("click", (e) => { if (openDd && !e.target.closest(".dd, .dd__list")) closeDd(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDd(); });
  addEventListener("scroll", (e) => { if (openDd && !e.target.closest?.(".dd__list")) closeDd(); }, true);
  addEventListener("resize", closeDd);
}
