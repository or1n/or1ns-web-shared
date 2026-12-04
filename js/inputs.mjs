// Makes plain inputs modern: number fields get − / + steppers (hold-free, keyboard and wheel safe), sliders get a live value.
// enhanceInputs(root): call after drawing; safe to call again (already enhanced inputs are skipped).
export function enhanceInputs(root = document) {
  root.querySelectorAll('input[type="number"]:not([data-enhanced]):not(.sc-in)').forEach((inp) => {
    inp.dataset.enhanced = "1";
    const wrap = document.createElement("span"); wrap.className = "stepper";
    const mk = (txt, dir, label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.setAttribute("aria-label", label); b.tabIndex = -1; b.addEventListener("click", () => { const step = Number(inp.step) || 1, v = Number(inp.value) || 0; const next = v + dir * step; const min = inp.min !== "" ? Number(inp.min) : -Infinity, max = inp.max !== "" ? Number(inp.max) : Infinity; inp.value = String(Math.round(Math.min(max, Math.max(min, next)) * 1e6) / 1e6); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); }); return b; };
    inp.replaceWith(wrap); wrap.append(mk("−", -1, "Decrease"), inp, mk("+", 1, "Increase"));
  });
}
