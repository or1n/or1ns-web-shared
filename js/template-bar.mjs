// A row of ready-made items a person adds with one click, some with a date first.
//   templateBar({ templates: [{ id, label, needsDate }], labels: { title, date, add }, onAdd(id, date) })
import { html, nothing } from "./view.mjs";

/** What to add, or null when a needed date is missing. Pure. */
export const chosen = (template, date) => (template.needsDate && !date ? null : { id: template.id, date: date || "" });

export function templateBar({ templates, labels, onAdd }) {
  return html`<section class="ui-card ui-card--pad" aria-label=${labels.title}><p class="small muted">${labels.title}</p>
    ${templates.map((tpl) => html`<form class="cluster" @submit=${(e) => {
      e.preventDefault();
      const c = chosen(tpl, String(new FormData(e.target).get("date") ?? ""));
      if (c) onAdd(c.id, c.date);
    }}><span>${tpl.label}</span>${tpl.needsDate ? html`<input class="input select--auto" type="date" name="date" required aria-label=${`${tpl.label}: ${labels.date}`}>` : nothing}<button class="btn btn--sm" type="submit">${labels.add}</button></form>`)}
  </section>`;
}
