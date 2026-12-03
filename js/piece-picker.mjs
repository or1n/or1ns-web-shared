// Piece picker (after msclassicfashion.com's style studio): worn pieces on the left, every piece on the right with
// a category menu, search and icon tiles. One click wears a piece; the worn list shows what is on and what it costs.
//
//   renderPiecePicker(host, {
//     slots:  [{ key: "claw", label: "Claw" }, ...],                         the worn list, in order
//     worn:   { claw: { id, name, icon, price, level, stats: [{ label, value, tone }] } },
//     pieces: [{ id, slot, name, icon, price, level, stats, dim }],           everything that can be worn
//     category: "claw" | "all",  query: "",
//     onWear(slot, id), onClear(slot), onCategory(key), onQuery(text), onSelect(slot)
//   })
// CSS: design/maple-ui.css (.pp*).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meso = (n) => (n == null ? "" : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n));
const icon = (src) => (src ? `<img class="pp-icon" src="${esc(src)}" alt="" loading="lazy">` : `<span class="pp-icon pp-icon--empty" aria-hidden="true">?</span>`);
const chips = (stats = []) => stats.slice(0, 4).map((s) => `<span class="stat-chip${s.tone ? " stat-chip--" + esc(s.tone) : ""}"><small>${esc(s.label)}</small>${esc(s.value)}</span>`).join("");

export function renderPiecePicker(host, o = {}) {
  if (!host) return;
  const slots = o.slots || [], worn = o.worn || {}, pieces = o.pieces || [];
  const cat = o.category || "all", q = (o.query || "").trim().toLowerCase();
  const list = pieces.filter((p) => (cat === "all" || p.slot === cat) && (!q || p.name.toLowerCase().includes(q)))
    .sort((a, b) => (a.dim ? 1 : 0) - (b.dim ? 1 : 0) || (a.level ?? 999) - (b.level ?? 999) || a.name.localeCompare(b.name));
  const wornCount = slots.filter((s) => worn[s.key]).length;
  host.innerHTML = `<div class="pp">
    <section class="pp__col pp__worn" aria-label="Worn pieces">
      <header class="pp__head"><span>Worn pieces</span><span class="pp__count">${wornCount}</span></header>
      <ul class="pp__rows">${slots.map((s) => {
        const w = worn[s.key];
        return `<li class="pp-row${o.category === s.key ? " is-on" : ""}${w ? "" : " is-empty"}" data-slot="${esc(s.key)}" tabindex="0" role="button" aria-label="${esc(s.label)}${w ? ": " + esc(w.name) : ": empty"}">
          ${icon(w?.icon)}<div class="pp-row__main"><b>${esc(w ? w.name : "Empty")}</b><small>${esc(s.label)}${w?.level != null ? " · Lv " + esc(w.level) : ""}</small><div class="stat-chips">${w ? chips(w.stats) : ""}</div></div>
          <div class="pp-row__side">${w?.price != null ? `<span class="pp-price" title="Usual price">${esc(meso(w.price))}</span>` : ""}${w ? `<button type="button" class="pp-x" data-clear="${esc(s.key)}" aria-label="Take off ${esc(w.name)}" title="Take off">✕</button>` : ""}</div></li>`;
      }).join("")}</ul>
    </section>
    <section class="pp__col pp__all" aria-label="All pieces">
      <header class="pp__head"><span>All pieces</span><span class="pp__count">${list.length}</span></header>
      <div class="pp__tools">
        <select class="pp-cat" aria-label="Category"><option value="all"${cat === "all" ? " selected" : ""}>All</option>${slots.map((s) => `<option value="${esc(s.key)}"${cat === s.key ? " selected" : ""}>${esc(s.label)}</option>`).join("")}</select>
        <input class="pp-q" type="search" placeholder="Search by name…" value="${esc(o.query || "")}" aria-label="Search pieces">
      </div>
      <div class="pp__grid" role="listbox" aria-label="Pieces">${list.map((p) => {
        const on = worn[p.slot]?.id === p.id;
        return `<button type="button" role="option" class="pp-tile${on ? " is-worn" : ""}${p.dim ? " is-dim" : ""}" data-slot="${esc(p.slot)}" data-id="${esc(p.id)}" aria-selected="${on}" title="${esc(p.name)}${p.level != null ? " · Lv " + esc(p.level) : ""}${p.price != null ? " · " + esc(meso(p.price)) : ""}">
          ${icon(p.icon)}<span class="pp-tile__name">${esc(p.name)}</span>${p.price != null ? `<span class="pp-tile__price">${esc(meso(p.price))}</span>` : ""}</button>`;
      }).join("") || `<p class="empty">No pieces match.</p>`}</div>
    </section></div>`;

  host.querySelector(".pp-cat").addEventListener("change", (e) => o.onCategory?.(e.target.value));
  const qi = host.querySelector(".pp-q");
  qi.addEventListener("input", () => o.onQuery?.(qi.value));
  host.querySelector(".pp__grid").addEventListener("click", (e) => { const t = e.target.closest(".pp-tile"); if (t) o.onWear?.(t.dataset.slot, t.dataset.id); });
  host.querySelector(".pp__rows").addEventListener("click", (e) => {
    const x = e.target.closest("[data-clear]"); if (x) { o.onClear?.(x.dataset.clear); return; }
    const r = e.target.closest(".pp-row"); if (r) { o.onSelect?.(r.dataset.slot); o.onCategory?.(r.dataset.slot); }
  });
  host.querySelector(".pp__rows").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".pp-row")) { e.preventDefault(); e.target.click(); } });
  if (o.keepFocus) { qi.focus(); const n = qi.value.length; qi.setSelectionRange(n, n); }
}
