// A searchable picker with grouped options instead of one long list: a button opens a panel with a search box and one column per group.
// Uses the native popover (Esc and click outside close it). Styles: design/ui-controls.css, colours from design/ui-tones.css.
//   groupPicker({ id: "cat", value: "car", groups: [{ id: "g", label: "Travel", tone: 3, options: [{ id: "car", label: "Car", icon: "🚗" }] }],
//     labels: { placeholder: "Choose", search: "Search", clear: "All categories", none: "Nothing found" }, onPick: (id) => {} })
import { html, nothing } from "./view.mjs";

const fold = (s) => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** The groups with only the options whose label (or group name) contains every word of the query. Pure. */
export function filterGroups(groups, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return groups.map((g) => ({ ...g, options: g.options.filter((o) => words.every((w) => fold(`${o.label} ${g.label}`).includes(w))) })).filter((g) => g.options.length);
}
export const findOption = (groups, id) => { for (const g of groups) { const o = g.options.find((x) => x.id === id); if (o) return { ...o, tone: o.tone ?? g.tone }; } return null; };

function search(e, groups) {
  const panel = e.target.closest(".ui-picker__panel");
  const shown = new Set(filterGroups(groups, e.target.value).flatMap((g) => g.options.map((o) => o.id)));
  for (const b of panel.querySelectorAll("[data-option]")) b.hidden = !shown.has(b.dataset.option);
  for (const g of panel.querySelectorAll(".ui-picker__group")) g.hidden = !g.querySelector("[data-option]:not([hidden])");
  panel.querySelector(".ui-picker__none").hidden = shown.size > 0;
}

/** @param {{ id: string, groups: any[], value?: string, onPick: (id: string) => void, labels: { placeholder: string, search: string, clear?: string, none: string }, name?: string }} o */
export function groupPicker({ id, groups, value = "", onPick, labels }) {
  const chosen = findOption(groups, value), pid = `pick-${id}`;
  const close = (e) => e.target.closest("[popover]").hidePopover();
  const pick = (e, v) => { close(e); onPick(v); };
  const opened = (e) => {
    if (e.newState !== "open") return;
    const input = e.target.querySelector("input");
    input.value = ""; search({ target: input }, groups); input.focus();
  };
  return html`<button type="button" class=${`btn ui-picker__button${chosen ? ` ui-tone--${chosen.tone}` : ""}`} popovertarget=${pid} aria-haspopup="dialog">
      ${chosen ? html`<span aria-hidden="true">${chosen.icon || ""}</span> ${chosen.label}` : labels.placeholder} <span aria-hidden="true">▾</span></button>
    <div class="ui-picker__panel" id=${pid} popover @toggle=${opened}>
      <div class="ui-picker__top"><input type="search" class="input" maxlength="40" placeholder=${labels.search} aria-label=${labels.search} @input=${(e) => search(e, groups)}>
        ${labels.clear ? html`<button type="button" class="btn btn--sm btn--ghost" @click=${(e) => pick(e, "")}>${labels.clear}</button>` : nothing}</div>
      <p class="ui-picker__none empty" hidden>${labels.none}</p>
      <div class="ui-picker__groups">${groups.map((g) => html`<section class=${`ui-picker__group ui-tone--${g.tone}`}><h4>${g.label}</h4>
        ${g.options.map((o) => html`<button type="button" class="ui-picker__option" data-option=${o.id} aria-pressed=${String(o.id === value)} @click=${(e) => pick(e, o.id)}><span aria-hidden="true">${o.icon || ""}</span> ${o.label}</button>`)}</section>`)}</div>
    </div>`;
}
