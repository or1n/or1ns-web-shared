// The citizenship and crafting box, the same in every app (Sin Builder, Scroll Lab). The data and the rules live in the hub's
// /formulas/npc.mjs (towns, grades, discounts, crafts); this draws them with lit-html. Bind it with bindCitizenBox(host, onChange).
//   import { citizenBoxView } from "/shared/js/citizen-box.mjs";  fresh(citizenBoxView(), host);
import { html } from "./view.mjs";
import { TOWNS, GRADE_NAMES, CRAFTS, shopDiscountPct, getCitizen } from "/formulas/npc.mjs";

export function citizenBoxView(c = getCitizen()) {
  const towns = [["", "None"], ...TOWNS.map((t) => [t, t.replace(/ City$/, "")])];
  return html`<div class="citizen-box"><div class="citizen-grid" data-stepper="fill sm">
    <label class="field"><span class="field__label">Citizenship town</span><select data-cz="town">${towns.map(([v, l]) => html`<option value=${v} ?selected=${(c.town || "") === v}>${l}</option>`)}</select></label>
    <label class="field"><span class="field__label" title=${GRADE_NAMES.map((n, i) => `${i + 1} ${n}`).join(", ")}>Grade (1-10)</span><input type="number" min="0" max="10" data-cz="grade" value=${c.grade ?? ""}></label>
    <label class="field"><span class="field__label" title=${`Left empty: the grade's own discount of ${shopDiscountPct(c.grade)}%`}>Discount %</span><input type="number" min="0" max="50" data-cz="discountPct" placeholder=${shopDiscountPct(c.grade)} value=${c.discountPct ?? ""}></label>
    ${CRAFTS.map(([k, l]) => html`<label class="field"><span class="field__label">${l}</span><input type="number" min="0" max="9" data-craft=${k} value=${c.craft?.[k] ?? 0}></label>`)}
  </div></div>`;
}
