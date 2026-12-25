// The citizenship and crafting box, the same in every app (Sin Builder, Scroll Lab). The tables (towns, grades, discounts, crafts) come from
// the hub's /api/citizen-tables (fetched once, before this module is ready); this draws them with lit-html. Bind it with bindCitizenBox from citizen.mjs.
//   import { citizenBoxView } from "/shared/js/citizen-box.mjs";  fresh(citizenBoxView(), host);
import { html } from "./view.mjs";
import { getCitizen } from "./citizen.mjs";

/** @type {{ towns: string[], gradeNames: string[], crafts: string[][], discounts: number[] }} */
const T = await fetch("/api/citizen-tables", { signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).catch(() => ({ towns: [], gradeNames: [], crafts: [], discounts: [] }));
const TOWNS = T.towns, GRADE_NAMES = T.gradeNames, CRAFTS = T.crafts;
const shopDiscountPct = (g) => T.discounts[Math.max(0, Math.min(10, Math.floor(Number(g) || 0)))] ?? 0;

export function citizenBoxView(c = getCitizen()) {
  const towns = [["", "None"], ...TOWNS.map((t) => [t, t.replace(/ City$/, "")])];
  return html`<div class="citizen-box"><div class="citizen-grid" data-stepper="fill sm">
    <label class="field"><span class="field__label">Citizenship town</span><select data-cz="town">${towns.map(([v, l]) => html`<option value=${v} ?selected=${(c.town || "") === v}>${l}</option>`)}</select></label>
    <label class="field"><span class="field__label" title=${GRADE_NAMES.map((n, i) => `${i + 1} ${n}`).join(", ")}>Grade (1-10)</span><input type="number" min="0" max="10" data-cz="grade" value=${c.grade ?? ""}></label>
    <label class="field"><span class="field__label" title=${`Left empty: the grade's own discount of ${shopDiscountPct(c.grade)}%`}>Discount %</span><input type="number" min="0" max="50" data-cz="discountPct" placeholder=${shopDiscountPct(c.grade)} value=${c.discountPct ?? ""}></label>
    ${CRAFTS.map(([k, l]) => html`<label class="field"><span class="field__label">${l}</span><input type="number" min="0" max="9" data-craft=${k} value=${c.craft?.[k] ?? 0}></label>`)}
  </div></div>`;
}
