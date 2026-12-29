// A register on screen: a form drawn from field descriptions and a table of the records with edit and delete. The server checks and
// totals everything (shared/node/register.mjs); this only draws and passes on what was typed.
//   registerView({ fields: [{ id, label, type: "text"|"date"|"money"|"int"|"select", required, max, min, options: [{ value, label }], column }],
//     rows, extra: [{ label, value: (row) => text, num }], editing, labels: { add, save, cancel, edit, del, empty, actions }, locale,
//     onSave(values, form), onEdit(row), onCancel(), onDelete(row) })
import { html, nothing, live } from "./view.mjs";
import { centsText, formatCents } from "./money.mjs";

/** The typed values of the form, as strings, one per field. get(name) reads one (a FormData's get). Pure. */
export const formValues = (fields, get) => Object.fromEntries(fields.map((f) => [f.id, String(get(f.id) ?? "")]));

/** A stored value as the text an input holds. Pure. */
export const inputText = (field, value) => (value === null || value === undefined ? "" : field.type === "money" ? centsText(value) : String(value));

/** A stored value as the text a table cell shows. Pure. */
export function cellText(field, value, locale) {
  if (value === null || value === undefined || value === "") return "-";
  if (field.type === "money") return formatCents(value, locale);
  if (field.type === "select") return field.options.find((o) => o.value === value)?.label ?? value;
  return String(value);
}

const numeric = (f) => f.type === "money" || f.type === "int";

function control(f, value) {
  if (f.type === "select") return html`<select class="select" name=${f.id}>${f.options.map((o) => html`<option value=${o.value} ?selected=${o.value === (value || f.options[0].value)}>${o.label}</option>`)}</select>`;
  return html`<input class="input" name=${f.id} type=${f.type === "date" ? "date" : f.type === "int" ? "number" : "text"} inputmode=${f.type === "money" ? "decimal" : nothing}
    ?required=${!!f.required} maxlength=${f.type === "text" ? (f.max ?? 120) : nothing} list=${f.list ?? nothing} min=${f.type === "int" ? (f.min ?? 0) : nothing} max=${f.type === "int" ? (f.max ?? nothing) : nothing} .value=${live(inputText(f, value))}>`;
}

export function registerView({ fields, rows, extra = [], editing = null, labels, locale, onSave, onEdit, onCancel, onDelete }) {
  const cols = fields.filter((f) => f.column !== false);
  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    onSave(formValues(fields, (n) => data.get(n)), e.target);
  };
  return html`<form class="ui-form" @submit=${submit}><div class="ui-auto-grid ui-auto-grid--narrow">${fields.map((f) => html`<label class="field"><span class="field__label">${f.label}</span>${control(f, editing?.[f.id])}</label>`)}</div>
      <p class="cluster"><button class="btn btn--primary btn--sm" type="submit">${editing ? labels.save : labels.add}</button>${editing ? html`<button class="btn btn--ghost btn--sm" type="button" @click=${onCancel}>${labels.cancel}</button>` : nothing}</p></form>
    ${rows.length ? html`<div class="table-wrap table-wrap--all"><table class="ui-table"><thead><tr>${cols.map((f) => html`<th class=${numeric(f) ? "num" : ""}>${f.label}</th>`)}${extra.map((x) => html`<th class=${x.num ? "num" : ""}>${x.label}</th>`)}<th>${labels.actions}</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr>${cols.map((f) => html`<td class=${numeric(f) ? "num" : ""} data-no-translate>${cellText(f, r[f.id], locale)}</td>`)}${extra.map((x) => html`<td class=${x.num ? "num" : ""}>${x.value(r)}</td>`)}
        <td><button type="button" class="link-btn" @click=${() => onEdit(r)}>${labels.edit}</button> <button type="button" class="link-btn" @click=${() => onDelete(r)}>${labels.del}</button></td></tr>`)}</tbody></table></div>` : html`<p class="empty">${labels.empty}</p>`}`;
}
