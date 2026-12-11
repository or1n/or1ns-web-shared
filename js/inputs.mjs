// The shared controls layer. Every app gets it through shell.mjs (startControls), nothing to call per app:
//   number inputs  -> − / + steppers
//   select         -> styled by pickers.mjs (loaded with the cursor); this file adds the wheel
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
  // one set of buttons only: a box that already sits in a stepper, or next to its own − / + buttons, is left alone
  const sib = [inp.previousElementSibling, inp.nextElementSibling];
  if (inp.closest(".stepper, [data-no-stepper]") || sib.some((x) => x?.tagName === "BUTTON" && /^[−+\-]$/.test(x.textContent.trim()))) return;
  const wrap = document.createElement("span"); wrap.className = "stepper";
  // options: data-stepper="fill sm" on the input or on any container around it (fill = full width of its field, sm = compact)
  for (const o of ((inp.dataset.stepper || (inp.closest("[data-stepper]") || {}).dataset?.stepper || "")).split(" ").filter(Boolean)) wrap.classList.add("stepper--" + o);
  const mk = (txt, dir, label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.setAttribute("aria-label", label); b.tabIndex = -1; b.addEventListener("click", () => clampStep(inp, dir)); return b; };
  inp.replaceWith(wrap); wrap.append(mk("−", -1, "Decrease"), inp, mk("+", 1, "Increase"));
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
  root.querySelectorAll('input[type="range"]:not([data-enhanced])').forEach(enhanceRange);
}

// ---- wheel over a control changes it; Ctrl+wheel keeps zooming ----
function onWheel(e) {
  if (e.ctrlKey || e.defaultPrevented) return;
  const dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0; if (!dir) return;
  const dd = e.target.closest?.(".pick-btn"), st = e.target.closest?.(".stepper"), rg = e.target.closest?.('input[type="range"]');
  if (dd && !dd.disabled) {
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
}
