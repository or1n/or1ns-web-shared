// Character stat window: coloured labels and cream cells, like the game's Character Stat window.
//   renderStatWindow(host, { title, rows: [...], onInput(id, value) })
// A row is one of:
//   { kind: "pink" | "green" | "blue", label: "LEVEL", value: "50" }                 read only
//   { kind: "green", label: "LUK", input: { id: "luk", value: 200, min: 0, max: 999 }, note: "+34 gear" }   editable
//   { kind: "sep" }                                                                  a thin separator
// CSS: design/maple-ui.css (.statw).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let focusId = null, focusPos = null, typeTimer = null;
export function renderStatWindow(host, { title = "CHARACTER STAT", rows = [], onInput } = {}) {
  if (!host) return;
  const body = rows.map((r) => {
    if (r.kind === "sep") return `<div class="statw__sep"></div>`;
    const value = r.html ? r.html : r.input
      ? `<input type="number" data-id="${esc(r.input.id)}" value="${esc(r.input.value)}" min="${esc(r.input.min ?? 0)}" max="${esc(r.input.max ?? 9999)}" step="${esc(r.input.step ?? 1)}" aria-label="${esc(r.label)}">`
      : `<span>${esc(r.value)}</span>`;
    return `<div class="statw__row"${r.title ? ` title="${esc(r.title)}"` : ""}><span class="statw__label statw__label--${esc(r.kind || "pink")}">${esc(r.label)}</span>
      <span class="statw__value">${value}${r.note ? `<small>${esc(r.note)}</small>` : ""}</span></div>`;
  }).join("");
  host.innerHTML = `<div class="statw" role="group" aria-label="Character stats"><div class="statw__head">${esc(title)}</div><div class="statw__body">${body}</div></div>`;
  // Commit when the box loses focus or Enter is pressed (typing "47" must not re-draw after the "4").
  host.querySelectorAll("input[data-id]").forEach((inp) => {
    // typing, the arrows and the mouse wheel all count: apply shortly after the last change, then give the box its focus back
    inp.addEventListener("input", () => { clearTimeout(typeTimer); typeTimer = setTimeout(() => { focusId = inp.dataset.id; focusPos = inp.selectionStart; onInput?.(inp.dataset.id, Number(inp.value)); }, 600); });
    inp.addEventListener("change", () => { clearTimeout(typeTimer); focusId = null; onInput?.(inp.dataset.id, Number(inp.value)); }); inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); }); });
  if (focusId) { const el = host.querySelector(`input[data-id="${focusId}"]`); if (el) { el.focus(); try { el.setSelectionRange(focusPos ?? el.value.length, focusPos ?? el.value.length); } catch { /* number boxes have no caret */ } } focusId = null; }
}
