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
//     onChange(slotKey, name), onSelect(slotKey), onStarsClick()
//   })
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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
const PAPER = `<svg class="eqw__paper" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid meet" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
  <circle cx="190" cy="105" r="62"/><path d="M128 120c-18 6-30 30-14 56"/><path d="M252 118c16 8 26 28 12 50"/>
  <path d="M150 168c-10 40-6 78 4 104l-34 26 8 40h134l8-40-34-26c10-26 14-64 4-104"/>
  <path d="M150 340v110l-24 14h52l6-12v-112M232 340v112l24 12h-52"/>
  <path d="M310 400c-22-6-44 4-52 24l-4 42h94l-6-34c8-6 12-18 6-30-6-12-20-16-30-12z"/><path d="M300 395l-4-24 18 14"/></svg>`;

const tone = (t) => (t ? ` stat-chip--${esc(t)}` : "");
export const chipsHtml = (stats = []) => stats.length
  ? `<div class="stat-chips">${stats.map((s) => `<span class="stat-chip${tone(s.tone)}">${s.label ? `<small>${esc(s.label)}</small>` : ""}${esc(s.value)}</span>`).join("")}</div>`
  : `<div class="stat-chips"></div>`;
export const iconHtml = (src, cls = "") => src ? `<img class="item-icon ${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="item-icon item-icon--empty ${cls}" aria-hidden="true">—</span>`;

export function renderEquipWindow(host, opts = {}) {
  if (!host) return;
  const slots = opts.slots || {};
  const choices = opts.choices || {};
  const stars = opts.stars || { sets: 0, perSet: 0, total: 0, watk: null };
  const cells = Object.entries(EQUIP_LAYOUT).map(([key, cell]) => {
    const style = `grid-column:${cell.col}/span ${cell.w || 1};grid-row:${cell.row}/span ${cell.h || 1}`;
    const selected = opts.selected === key ? " is-selected" : "";
    if (cell.kind === "stars") {
      return `<div class="eqw-slot eqw-stars${selected}" style="${style}" data-slot="${key}" tabindex="0" role="button" aria-label="Stars: ${esc(stars.total)} in ${esc(stars.sets)} sets">
        <div class="eqw-slot__top"><span class="eqw-label">${esc(cell.label)}</span>${stars.watk != null ? `<span class="eqw-price">W.ATK +${esc(stars.watk)}</span>` : ""}</div>
        <div><div class="eqw-stars__count">${esc(Number(stars.total || 0).toLocaleString("en-US"))}</div><div class="eqw-stars__sets">${esc(stars.sets)} set(s) × ${esc(stars.perSet)}</div></div>
        <div class="stat-chips"></div>
      </div>`;
    }
    const worn = slots[key]?.name || "";
    const list = choices[key] || [];
    const pick = list.find((c) => c.name === worn) || null;
    const select = list.length
      ? `<select class="eqw-name" data-f="name" aria-label="${esc(cell.label)} item"><option value="">empty</option>${list.map((c) => `<option value="${esc(c.name)}"${c.name === worn ? " selected" : ""}>${esc(c.label ?? c.name)}${c.level != null ? " · Lv" + esc(c.level) : ""}</option>`).join("")}</select>`
      : `<input class="eqw-name" data-f="name" placeholder="empty" aria-label="${esc(cell.label)} item" value="${esc(worn)}">`;
    return `<div class="eqw-slot${worn ? " is-filled" : ""}${selected}" style="${style}" data-slot="${key}" tabindex="0" role="button">
      <div class="eqw-slot__top"><span class="eqw-label">${esc(cell.label)}</span>${pick?.price ? `<span class="eqw-price" title="Usual price">${esc(Number(pick.price).toLocaleString("en-US"))}</span>` : ""}</div>
      <div class="eqw-slot__main">${iconHtml(pick?.icon)}${select}</div>
      ${chipsHtml(pick?.stats)}
    </div>`;
  }).join("");

  host.innerHTML = `<div class="eqw" role="group" aria-label="Equipment inventory">
    <div class="eqw__head"><span>EQUIPMENT INVENTORY</span><span aria-hidden="true">✕</span></div>
    <div class="eqw__tabs" aria-hidden="true"><span class="eqw__tab is-on">Equip</span><span class="eqw__tab">Deco</span><span class="eqw__tab">Beauty</span></div>
    <div class="eqw__body">${PAPER}<div class="eqw__grid">${cells}</div></div>
    ${opts.note ? `<p class="eqw-note">${esc(opts.note)}</p>` : ""}
  </div>`;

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
