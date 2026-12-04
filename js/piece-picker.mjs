// Piece picker (after msclassicfashion.com's style studio): worn pieces on the left, every piece on the right with
// a category menu, search and icon tiles. One click wears a piece; the worn list shows what is on and what it costs.
//
//   renderPiecePicker(host, {
//     slots:  [{ key: "claw", label: "Claw" }, ...],                         the worn list, in order
//     worn:   { claw: { id, name, icon, price, level, stats: [{ label, value, tone }] } },
//     pieces: [{ id, slot, name, icon, price, level, gender, stats, dim, always, pin }],   everything that can be worn
//         always: shown whatever the level / job / gender filters say (stars, pet equips: they have no level or job)
//         pin:    sorted before everything else (stars first)
//     category: "claw" | "all",  query: "",
//     filters: { job, lvMin, lvMax, gender },   blank / 0 = no limit
//     onWear(slot, id), onClear(slot), onCategory(key), onQuery(text), onFilter(filters), onSelect(slot)
//   })
// Typing in the search or level boxes only refreshes the list below them: the boxes keep focus and what you typed.
// CSS: design/maple-ui.css (.pp*).
import { GENDERS, genderOk } from "./gender.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meso = (n) => (n == null ? "" : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n));
const icon = (src) => (src ? `<img class="pp-icon" src="${esc(src)}" alt="" loading="lazy">` : `<span class="pp-icon pp-icon--empty" aria-hidden="true">?</span>`);
const chips = (stats = []) => stats.slice(0, 4).map((s) => `<span class="stat-chip${s.tone ? " stat-chip--" + esc(s.tone) : ""}"><small>${esc(s.label)}</small>${esc(s.value)}</span>`).join("");
const NO_LEVEL = new Set(["stars", "pet", "hair", "face", "skin"]);   // categories without a level, job or gender: those controls are greyed out

export function renderPiecePicker(host, o = {}) {
  if (!host) return;
  const slots = o.slots || [], worn = o.worn || {}, pieces = o.pieces || [];
  let cat = o.category || "all";
  const f = { job: "usable", lvMin: 0, lvMax: 0, gender: "any", ...(o.filters || {}) };
  const wornCount = slots.filter((s) => worn[s.key]).length;
  host.innerHTML = `<div class="pp${o.allFirst ? " pp--all-first" : ""}">
    <section class="pp__col pp__worn" aria-label="Worn pieces">
      <header class="pp__head"><span>${esc(o.wornTitle || "Equipment")}</span><span class="pp__count">${wornCount}</span></header>
      <ul class="pp__rows">${slots.map((s) => {
        const w = worn[s.key];
        return `<li class="pp-row${o.category === s.key ? " is-on" : ""}${w ? "" : " is-empty"}${s.disabled ? " is-disabled" : ""}" data-slot="${esc(s.key)}" tabindex="0" role="button" aria-label="${esc(s.label)}${w ? ": " + esc(w.name) : ": empty"}">
          ${icon(w?.icon)}<div class="pp-row__main"><b>${esc(s.disabled ? s.disabled : w ? w.name : "Empty")}</b><small>${esc(s.label)}${w?.level != null ? " · Lv " + esc(w.level) : ""}</small><div class="stat-chips">${w ? chips(w.stats) : ""}</div></div>
          <div class="pp-row__side">${w?.price != null ? `<span class="pp-price" title="Usual price">${esc(meso(w.price))}</span>` : ""}${w ? `<button type="button" class="pp-x" data-clear="${esc(s.key)}" aria-label="Take off ${esc(w.name)}" title="Take off">✕</button>` : ""}</div></li>`;
      }).join("")}</ul>
    </section>
    <section class="pp__col pp__all" aria-label="All pieces">
      <header class="pp__head"><span>${esc(o.allTitle || "All pieces")}</span><span class="pp__count" id="pp-count"></span></header>
      <div class="pp__filters">
        <label class="field"><span class="field__label">Job</span><select class="pp-job" aria-label="Job">${[["usable", "Usable by my job"], ["Thief", "Thief only"], ["Any", "Any job"], ["all", "All (incl. unknown)"]].map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="field"><span class="field__label">Sort</span><select class="pp-sort" aria-label="Sort"><option value="level">Level</option><option value="name">Name</option><option value="price">Price</option></select></label>
        <label class="field"><span class="field__label">Gender</span><select class="pp-gender" aria-label="Gender">${GENDERS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="field"><span class="field__label">Level from</span><input class="pp-lv1" type="number" min="0" max="200" inputmode="numeric" placeholder="any" aria-label="Lowest level"></label>
        <label class="field"><span class="field__label">to</span><input class="pp-lv2" type="number" min="0" max="200" inputmode="numeric" placeholder="any" aria-label="Highest level"></label>
        <button type="button" class="btn btn--sm btn--ghost pp-reset" title="Clear job, gender and level limits">Reset</button>
      </div>
      <div class="pp__tools">
        <select class="pp-cat" aria-label="Category"><option value="all">All</option>${slots.map((s) => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join("")}${(o.extraCats || []).map((s) => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join("")}</select>
        <input class="pp-q" type="search" placeholder="Search by name…" aria-label="Search pieces">
      </div>
      <div class="pp__grid" role="listbox" aria-label="Pieces"></div>
      <div class="pp__hint" id="pp-hint" aria-live="polite"></div>
    </section></div>`;

  const $ = (s) => host.querySelector(s);
  const grid = $(".pp__grid"), qi = $(".pp-q");
  $(".pp-job").value = f.job; $(".pp-gender").value = f.gender; $(".pp-sort").value = f.sort || "level"; $(".pp-lv1").value = f.lvMin || ""; $(".pp-lv2").value = f.lvMax || ""; $(".pp-cat").value = cat; qi.value = o.query || "";

  const read = () => ({ sort: $(".pp-sort").value, job: $(".pp-job").value, gender: $(".pp-gender").value, lvMin: Number($(".pp-lv1").value) || 0, lvMax: Number($(".pp-lv2").value) || 0 });
  const jobOk = (p, v) => v.job === "all" || (v.job === "usable" ? p.job == null || p.job === "Thief" || p.job === "Any" : p.job === v.job);
  const lvOk = (p, v) => p.level == null || ((!(v.lvMin > 0) || p.level >= v.lvMin) && (!(v.lvMax > 0) || p.level <= v.lvMax));
  let limit = 120;   // icon tiles are drawn in pages: hundreds of images at once would freeze the page
  let drawList = function (resetLimit = true) {
    if (resetLimit) limit = 120;
    const v = read(), q = qi.value.trim().toLowerCase();
    const off = NO_LEVEL.has(cat);                                // stars and pet equips have no level, job or gender
    for (const s of [".pp-job", ".pp-gender", ".pp-lv1", ".pp-lv2"]) { $(s).disabled = off; $(s).closest(".field").classList.toggle("is-off", off); }
    $(".pp-lv1").title = $(".pp-lv2").title = off ? "No level for this kind of piece" : "";
    const list = pieces.filter((p) => (cat === "all" || p.slot === cat) && (!q || p.name.toLowerCase().includes(q)) && (p.always || (jobOk(p, v) && lvOk(p, v) && genderOk(p.gender, v.gender))))
      .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (a.dim ? 1 : 0) - (b.dim ? 1 : 0) || (v.sort === "name" ? a.name.localeCompare(b.name) : v.sort === "price" ? (a.price ?? Infinity) - (b.price ?? Infinity) : (a.level ?? 999) - (b.level ?? 999)) || a.name.localeCompare(b.name));
    $("#pp-count").textContent = list.length;
    grid.scrollTop = 0;
    grid.innerHTML = list.slice(0, limit).map((p) => {
      const on = worn[p.slot]?.id === p.id;
      return `<button type="button" role="option" class="pp-tile${on ? " is-worn" : ""}${p.dim ? " is-dim" : ""}" data-slot="${esc(p.slot)}" data-id="${esc(p.id)}" aria-selected="${on}" title="${esc(p.name)}${p.level != null ? " · Lv " + esc(p.level) : ""}${p.gender ? " · " + p.gender : ""}${p.price != null ? " · " + esc(meso(p.price)) : ""}">
        ${icon(p.icon)}<span class="pp-tile__name">${esc(p.name)}</span>${p.price != null ? `<span class="pp-tile__price">${esc(meso(p.price))}</span>` : ""}</button>`;
    }).join("") + (list.length > limit ? `<button type="button" class="btn btn--sm pp-more" data-more>Show ${Math.min(120, list.length - limit)} more (${list.length - limit} left)</button>` : "") || `<p class="empty">No pieces match. Widen the level, gender or job, or press Reset.</p>`;
  };
  const hint = () => { const h = $("#pp-hint"); const more = grid.scrollHeight - grid.clientHeight - grid.scrollTop > 4; h.textContent = more ? "↓ scroll for more pieces" : ""; };
  grid.addEventListener("scroll", hint, { passive: true });
  const baseDraw = drawList;
  drawList = function (r) { baseDraw(r); requestAnimationFrame(hint); };
  drawList();

  // filters: refresh the list as you type (no rebuild, so focus stays); tell the app so it can remember them
  let t = null;
  const filtersChanged = () => { drawList(); clearTimeout(t); t = setTimeout(() => o.onFilter?.(read()), 250); };
  host.querySelectorAll(".pp-job, .pp-sort, .pp-gender, .pp-lv1, .pp-lv2").forEach((x) => { x.addEventListener("input", filtersChanged); x.addEventListener("change", filtersChanged); });
  $(".pp-reset").addEventListener("click", () => { $(".pp-job").value = "usable"; $(".pp-sort").value = "level"; $(".pp-gender").value = "any"; $(".pp-lv1").value = ""; $(".pp-lv2").value = ""; filtersChanged(); });
  $(".pp-cat").addEventListener("change", (e) => { cat = e.target.value; drawList(); o.onCategory?.(cat); });
  qi.addEventListener("input", () => { drawList(); o.onQuery?.(qi.value); });
  grid.addEventListener("click", (e) => { if (e.target.closest("[data-more]")) { limit += 120; drawList(false); return; } const tl = e.target.closest(".pp-tile"); if (tl) o.onWear?.(tl.dataset.slot, tl.dataset.id); });
  $(".pp__rows").addEventListener("click", (e) => {
    const x = e.target.closest("[data-clear]"); if (x) { o.onClear?.(x.dataset.clear); return; }
    const r = e.target.closest(".pp-row"); if (r) { if (r.classList.contains("is-disabled")) { o.onEnable?.(r.dataset.slot); return; } o.onSelect?.(r.dataset.slot); o.onCategory?.(r.dataset.slot); }
  });
  $(".pp__rows").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".pp-row")) { e.preventDefault(); e.target.click(); } });
  if (o.keepFocus) { qi.focus(); const n = qi.value.length; qi.setSelectionRange(n, n); }
}
