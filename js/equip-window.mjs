// Equipment window: the MapleStory Classic "Equipment Inventory" as a vector layout, shared by every MapleStory app.
// Title bar, Equip tab, a 4 x 6 grid of rectangular slots over a faint character and pet, like the game's Equip tab.
// Each slot shows the item's icon, a picker with every item you can wear there, its price and its stats.
// The 4th cell of the weapon row (the shield in the game) is the STARS slot, since a claw user throws stars.
// CSS: design/maple-ui.css (.eqw). Light and dark come from the theme.
//
//   renderEquipWindow(host, {
//     slots:   { hat: { name }, ear: { name }, ... },                          what is worn
//     choices: { hat: [{ name, icon, price, level, stats: [{ label, value, tone }] }], ... },
//     stars:   { sets, perSet, total, watk },
//     selected: "hat",                                                          highlighted slot
//     layout, title, tabs: another set of slots ({ key: { label, col, row } }, e.g. cash-slots.mjs), its title and tab names
//     onChange(slotKey, name), onSelect(slotKey), onStarsClick()
//   })
import { itemIcon } from "./item-icon.mjs";
import { html, nothing, fresh, sty } from "./view.mjs";

// Grid placement (column, row, height), 1-based, from the Equip tab of the game window.
export const EQUIP_LAYOUT = {
  hat:    { label: "HAT",     col: 2, row: 1 },
  ear:    { label: "EAR ACC", col: 3, row: 2 },
  cape:   { label: "CAPE",    col: 1, row: 3 },
  top:    { label: "TOP",     col: 2, row: 3 },
  weapon: { label: "WEAPON",  col: 3, row: 3 },
  stars:  { label: "STARS",   col: 4, row: 3, kind: "stars" },
  gloves: { label: "GLOVES",  col: 1, row: 4 },
  bottom: { label: "BOTTOM",  col: 2, row: 4 },
  shoes:  { label: "SHOES",   col: 2, row: 5 },
  pet:    { label: "PET EQP", col: 4, row: 5, h: 2 },
};

// A faint character and pet behind the slots (vector, so it follows the theme).
const PAPER = html`<svg class="eqw__paper" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid meet" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
  <circle cx="190" cy="105" r="62"/><path d="M128 120c-18 6-30 30-14 56"/><path d="M252 118c16 8 26 28 12 50"/>
  <path d="M150 168c-10 40-6 78 4 104l-34 26 8 40h134l8-40-34-26c10-26 14-64 4-104"/>
  <path d="M150 340v110l-24 14h52l6-12v-112M232 340v112l24 12h-52"/>
  <path d="M310 400c-22-6-44 4-52 24l-4 42h94l-6-34c8-6 12-18 6-30-6-12-20-16-30-12z"/><path d="M300 395l-4-24 18 14"/></svg>`;

const chips = (stats = []) => html`<div class="stat-chips">${stats.map((s) => html`<span class=${"stat-chip" + (s.tone ? " stat-chip--" + s.tone : "")}>${s.label ? html`<small>${s.label}</small>` : nothing}${s.value}</span>`)}</div>`;
// E5: the picture sits in the shared item slot (.ms-slot); an empty slot is the same frame without a picture
const icon = (src) => html`<span class="ms-slot" aria-hidden="true">${src ? itemIcon({ icon: src }, { size: 32 }) : nothing}</span>`;

export function renderEquipWindow(host, opts = {}) {
  if (!host) return;
  const slots = opts.slots || {};
  const choices = opts.choices || {};
  const stars = opts.stars || { sets: 0, perSet: 0, total: 0, watk: null };
  const layout = opts.layout || EQUIP_LAYOUT;
  const cols = Math.max(...Object.values(layout).map((c) => c.col));
  const tabs = opts.tabs || ["Equip", "Deco", "Beauty"];
  const cells = Object.entries(layout).map(([key, cell]) => {
    const style = `grid-column:${cell.col}/span ${cell.w || 1};grid-row:${cell.row}/span ${cell.h || 1}`;
    const selected = opts.selected === key ? " is-selected" : "";
    if (cell.kind === "stars") {
      return html`<div class=${"eqw-slot eqw-stars" + selected} ${sty(style)} data-slot=${key} tabindex="0" role="button" aria-label=${`Stars: ${stars.total} in ${stars.sets} sets`}>
        <div class="eqw-slot__top"><span class="eqw-label">${cell.label}</span>${stars.watk != null ? html`<span class="eqw-price">W.ATK +${stars.watk}</span>` : nothing}</div>
        <div><div class="eqw-stars__count">${Number(stars.total || 0).toLocaleString("en-US")}</div><div class="eqw-stars__sets">${stars.sets} set(s) × ${stars.perSet}</div></div>
        <div class="stat-chips"></div>
      </div>`;
    }
    const worn = slots[key]?.name || "";
    const list = choices[key] || [];
    const pick = list.find((c) => c.name === worn) || slots[key] || null;
    const select = list.length
      ? html`<select class="eqw-name" data-f="name" aria-label=${cell.label + " item"}><option value="">empty</option>${list.map((c) => html`<option value=${c.name} ?selected=${c.name === worn}>${c.label ?? c.name}${c.level != null ? " · Lv" + c.level : ""}</option>`)}</select>`
      : html`<input class="eqw-name" data-f="name" placeholder="empty" aria-label=${cell.label + " item"} .value=${worn}>`;
    return html`<div class=${"eqw-slot" + (worn ? " is-filled" : "") + selected} ${sty(style)} data-slot=${key} tabindex="0" role="button">
      <div class="eqw-slot__top"><span class="eqw-label">${cell.label}</span>${pick?.price ? html`<span class="eqw-price" title="Usual price">${Number(pick.price).toLocaleString("en-US")}</span>` : nothing}</div>
      <div class="eqw-slot__main">${icon(pick?.icon)}${select}</div>
      ${chips(pick?.stats)}
    </div>`;
  });

  fresh(html`<div class=${"eqw ms-panel ms-panel--game" + (cols === 3 ? " eqw--cols3" : "")} role="group" aria-label="Equipment inventory">
    <div class="eqw__head"><span>${opts.title || "EQUIPMENT INVENTORY"}</span><span aria-hidden="true">✕</span></div>
    <div class="eqw__tabs" aria-hidden="true">${tabs.map((t, i) => html`<span class=${"eqw__tab" + (i ? "" : " is-on")}>${t}</span>`)}</div>
    <div class="eqw__body">${PAPER}<div class="eqw__grid">${cells}</div></div>
    ${opts.note ? html`<p class="eqw-note">${opts.note}</p>` : nothing}
  </div>`, host);

  const grid = host.querySelector(".eqw__grid");
  grid.addEventListener("change", (e) => {
    const sel = e.target.closest("[data-f=name]");
    if (!sel) return;
    opts.onChange?.(sel.closest("[data-slot]").dataset.slot, sel.value);
  });
  grid.addEventListener("click", (e) => {
    const slot = e.target.closest("[data-slot]");
    if (!slot || e.target.closest("select, input")) return;
    if (slot.dataset.slot === "stars") opts.onStarsClick?.(); else opts.onSelect?.(slot.dataset.slot);
  });
  grid.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".eqw-slot")) { e.preventDefault(); e.target.click(); }
  });
}
