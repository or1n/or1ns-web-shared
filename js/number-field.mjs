// A number setting: a number box and a slider that follow each other. The box is editable on its own (type, arrow keys), the mouse wheel changes the
// value while the pointer is over the field (Shift = 10 x the step), values are clamped to min and max, which are shown. lit-html; looks in shared/design (ui-number).
import { html } from "./view.mjs";

/** Decimals of a step (0.25 -> 2), so 0.1 + 0.2 style drift never shows. */
const decimals = (s) => { const t = String(s); return t.includes(".") ? t.split(".")[1].length : 0; };
/** Round to the step grid (anchored at min) and to the step's decimals, then clamp. */
export function snap(v, { min = -Infinity, max = Infinity, step = 1 } = {}) {
  const base = Number.isFinite(min) ? min : 0, n = Number(v);
  if (!Number.isFinite(n)) return Number.isFinite(min) ? min : 0;
  const k = step > 0 ? Math.round((n - base) / step) * step + base : n;
  return Math.min(max, Math.max(min, Number(k.toFixed(Math.max(decimals(step), decimals(base), 6)))));
}
/** One step up (dir 1) or down (-1); big = 10 x. The result is on the grid and inside min and max. */
export function stepValue(v, dir, { min = -Infinity, max = Infinity, step = 1 } = {}, big = false) {
  const d = (Number.isFinite(Number(v)) ? Number(v) : 0) + (dir < 0 ? -1 : 1) * step * (big ? 10 : 1);
  return snap(d, { min, max, step });
}
/** Text typed into the box: a number (comma or dot) clamped to min and max, or null while it is not a number yet (empty, "-", "1."). Typing is not snapped to the grid. */
export function parseTyped(text, { min = -Infinity, max = Infinity } = {}) {
  const t = String(text).trim().replace(",", ".");
  if (t === "" || !/^-?\d*\.?\d+$/.test(t)) return null;
  return Math.min(max, Math.max(min, Number(t)));
}
/** What to apply while the person is still typing: the number only once it is inside the limits (so "3" on the way to "30" is left alone), else null. */
export function liveTyped(text, { min = -Infinity, max = Infinity } = {}) {
  const v = parseTyped(text);
  return v !== null && v >= min && v <= max ? v : null;
}
/** Every plain number box under root changes with the mouse wheel while the pointer is over it, as numberField does (Shift = 10 x the step). Returns the undo. */
export function wheelNumbers(root = document) {
  const wheel = (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (el?.tagName !== "INPUT" || el.type !== "number" || el.disabled || el.readOnly || !e.deltaY) return;
    e.preventDefault();
    const num = (a, d) => (a === "" ? d : Number(a));
    el.value = String(stepValue(el.value === "" ? num(el.min, 0) : el.value, e.deltaY < 0 ? 1 : -1, { min: num(el.min, -Infinity), max: num(el.max, Infinity), step: num(el.step, 1) || 1 }, e.shiftKey));
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  root.addEventListener("wheel", wheel, { passive: false });
  return () => root.removeEventListener("wheel", wheel);
}
/** Wheel: scrolling up (deltaY < 0) raises the value. */
export const wheelValue = (v, deltaY, o, shift) => stepValue(v, deltaY < 0 ? 1 : -1, o, !!shift);

/** @param {{ label: string, value: number, min: number, max: number, step?: number, unit?: string, onChange: (v: number) => void, slider?: boolean, id?: string, hint?: string, reason?: string, sliderMax?: number, sliderLabel?: string }} o - reason: why the field is disabled (shown, and both inputs disabled) */
/** @param {any} o */
export function numberField({ label, value, min, max, step = 1, unit = "", onChange, slider = true, id, hint, reason = "", sliderMax = max, sliderLabel = `${label} slider` }) {
  const o = { min, max, step }, fid = id || "num-" + label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const wheel = (e) => { if (reason) return; e.preventDefault(); onChange(wheelValue(Number(value), e.deltaY, o, e.shiftKey)); };
  const key = (e) => {
    const dir = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (dir) { e.preventDefault(); onChange(stepValue(Number(value), dir, o, e.shiftKey)); }
  };
  const typed = (e) => { const v = liveTyped(e.target.value, o); if (v !== null) onChange(v); };
  const done = (e) => { const v = parseTyped(e.target.value, o); e.target.value = String(v ?? value); if (v !== null && v !== Number(value)) onChange(v); };
  const all = (e) => e.target.select();   // a click or Tab into the box selects the number, so typing replaces it
  return html`<div class="ui-number" @wheel=${wheel}>
    <label class="ui-number__label" for=${fid}>${label}</label>
    <span class="ui-number__row">
      <input class="ui-number__box" id=${fid} type="text" inputmode="decimal" autocomplete="off" role="spinbutton" aria-valuemin=${min} aria-valuemax=${max} aria-valuenow=${value}
        .value=${String(value)} ?disabled=${!!reason} @focus=${all} @input=${typed} @change=${done} @keydown=${key}>
      ${unit ? html`<span class="ui-number__unit" aria-hidden="true">${unit}</span>` : ""}
      ${slider ? html`<input class="ui-number__slider" type="range" min=${min} max=${sliderMax} step=${step} ?disabled=${!!reason} .value=${String(value)} aria-label=${sliderLabel} @input=${(e) => onChange(Number(e.target.value))}>` : ""}
    </span>
    <span class="ui-number__range" aria-hidden="true">${reason || hint || `${min} to ${max}${unit ? " " + unit : ""}`}</span>
  </div>`;
}

/** A group's title with a few small number boxes on the same line, so it is plain what they belong to: "Vitals   Padding [4] X [3] Y".
 * @param {{ title: string, label: string, min: number, max: number, step?: number, fields: { name: string, value: number, onChange: (v: number) => void }[] }} o */
export function groupHead({ title, label, min, max, step = 1, fields }) {
  const o = { min, max, step };
  return html`<div class="ui-grouphead"><h3>${title}</h3><span class="ui-grouphead__label">${label}</span>${fields.map((f) => html`<label><input class="input" type="text" inputmode="decimal" autocomplete="off" role="spinbutton" aria-label=${`${title} ${label.toLowerCase()} ${f.name}`} aria-valuemin=${min} aria-valuemax=${max} aria-valuenow=${f.value}
    .value=${String(f.value)} @focus=${(e) => e.target.select()} @change=${(e) => { const v = parseTyped(e.target.value, o); if (v === null) e.target.value = String(f.value); else f.onChange(v); }}
    @keydown=${(e) => { const dir = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0; if (dir) { e.preventDefault(); f.onChange(stepValue(f.value, dir, o, e.shiftKey)); } }}
    @wheel=${(e) => { e.preventDefault(); f.onChange(wheelValue(f.value, e.deltaY, o, e.shiftKey)); }}> ${f.name}</label>`)}</div>`;
}
