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
import { genderOk, getGender } from "./gender.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const meso = (n) => (n == null ? "" : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n));
const icon = (src, alt) => (src ? `<img class="pp-icon" src="${esc(src)}"${alt ? ` data-alt="${esc(alt)}"` : ""} alt="" loading="lazy" decoding="async">` : `<span class="pp-icon pp-icon--empty" aria-hidden="true">?</span>`);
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
      ${o.look ? `<div class="pp-look" role="group" aria-label="Look">${o.look.map((l) => `<button type="button" class="${o.category === l.key ? "is-on" : ""}" data-look="${esc(l.key)}" title="${esc(l.label)}" aria-label="${esc(l.label)}"><img src="${esc(l.icon)}" alt=""></button>`).join("")}</div>` : ""}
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
        <div class="pp-jobs" role="group" aria-label="Which jobs"><button type="button" class="chip-btn is-on" data-job="Thief" aria-pressed="true" title="Gear for your own job">${esc(o.jobName || "Thief")}</button><button type="button" class="chip-btn is-on" data-job="Any" aria-pressed="true" title="Gear any job can wear">Any job</button></div>
        <div class="pp-levels"><label class="field"><span class="field__label">Level from</span><input class="pp-lv1" type="number" min="0" max="200" inputmode="numeric" placeholder="any" aria-label="Lowest level"></label>
        <label class="field"><span class="field__label">to</span><input class="pp-lv2" type="number" min="0" max="200" inputmode="numeric" placeholder="any" aria-label="Highest level"></label>
        <button type="button" class="btn btn--sm btn--ghost pp-reset" title="Clear the job and level limits">Reset</button></div>
      </div>
      <div class="pp__tools">
        <select class="pp-cat" aria-label="Category"><option value="all">All</option>${slots.map((s) => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join("")}${(o.extraCats || []).map((s) => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join("")}</select>
        <input class="pp-q" type="search" placeholder="Search by name…" aria-label="Search pieces">
      </div>
      <div class="pp-sorts" role="group" aria-label="Sort"><span class="small muted">Sort</span>${[["level", "Level"], ["name", "Name"], ["price", "Price"]].map(([k, l]) => `<button type="button" class="chip-btn" data-sort="${k}" data-label="${l}" aria-pressed="false">${l}</button>`).join("")}</div>
      <div class="pp__grid" role="listbox" aria-label="Pieces"></div>
      <div class="pp__hint" id="pp-hint" aria-live="polite"></div>
    </section></div>`;

  const $ = (s) => host.querySelector(s);
  const grid = $(".pp__grid"), qi = $(".pp-q");
  let sortKey = f.sort || "level", sortDir = f.sortDir === -1 ? -1 : 1;
  const GLYPH = { level: ["0–99", "99–0"], name: ["A–Z", "Z–A"], price: ["low–high", "high–low"] };
  const jobsOn = (j) => j === "all" || j === "usable" ? ["Thief", "Any"] : [j];
  host.querySelectorAll(".pp-jobs [data-job]").forEach((b) => { const on = jobsOn(f.job).includes(b.dataset.job); b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
  const markSort = () => host.querySelectorAll(".pp-sorts [data-sort]").forEach((b) => { const on = b.dataset.sort === sortKey; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); const g = GLYPH[b.dataset.sort]; b.innerHTML = `${esc(b.dataset.label)}${on ? ` <span class="sort-glyph" title="Click again to reverse">${sortDir > 0 ? "▲" : "▼"} ${g[sortDir > 0 ? 0 : 1]}</span>` : ""}`; }); markSort();
  $(".pp-lv1").value = f.lvMin || ""; $(".pp-lv2").value = f.lvMax || ""; $(".pp-cat").value = cat; qi.value = o.query || "";

  const read = () => ({ sortDir, sort: sortKey, job: (() => { const on = [...host.querySelectorAll(".pp-jobs .is-on")].map((b) => b.dataset.job); return on.length === 2 || !on.length ? "usable" : on[0]; })(), gender: getGender(), lvMin: Number($(".pp-lv1").value) || 0, lvMax: Number($(".pp-lv2").value) || 0 });
  const jobOk = (p, v) => v.job === "all" || (v.job === "usable" ? p.job == null || p.job === "Thief" || p.job === "Any" : p.job === v.job);
  const lvOk = (p, v) => p.level == null || ((!(v.lvMin > 0) || p.level >= v.lvMin) && (!(v.lvMax > 0) || p.level <= v.lvMax));
  let limit = 120;   // icon tiles are drawn in pages: hundreds of images at once would freeze the page
  let drawList = function (resetLimit = true) {
    if (resetLimit) limit = 120;
    const v = read(), q = qi.value.trim().toLowerCase();
    const off = NO_LEVEL.has(cat);                                // stars and pet equips have no level, job or gender
    $(".pp__filters").hidden = off; $(".pp-sorts").hidden = off;     // nothing to filter or sort by but the name
    $(".pp-lv1").title = $(".pp-lv2").title = off ? "No level for this kind of piece" : "";
    const list = pieces.filter((p) => (cat === "all" || p.slot === cat) && (!q || p.name.toLowerCase().includes(q)) && (p.always || (jobOk(p, v) && lvOk(p, v) && genderOk(p.gender, v.gender))))
      .sort((a, b) => {
        const stars = cat === "stars" || (cat === "all" && a.slot === "stars" && b.slot === "stars");
        const by = v.sort === "name" || off ? a.name.localeCompare(b.name, undefined, { numeric: true }) : v.sort === "price" ? (a.price ?? Infinity) - (b.price ?? Infinity) : (a.level ?? 999) - (b.level ?? 999);
        return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (a.dim ? 1 : 0) - (b.dim ? 1 : 0) || (stars ? (b.rank ?? 0) - (a.rank ?? 0) : by * (v.sortDir || 1)) || a.name.localeCompare(b.name);
      });
    $("#pp-count").textContent = list.length;
    grid.scrollTop = 0;
    grid.innerHTML = list.slice(0, limit).map((p) => {
      const on = worn[p.slot]?.id === p.id;
      return `<button type="button" role="option" class="pp-tile${on ? " is-worn" : ""}${p.dim ? " is-dim" : ""}" data-slot="${esc(p.slot)}" data-id="${esc(p.id)}" aria-selected="${on}" title="${esc(p.name)}${p.level != null ? " · Lv " + esc(p.level) : ""}${p.gender ? " · " + p.gender : ""}${p.price != null ? " · " + esc(meso(p.price)) : ""}">
        ${icon(p.icon, p.iconAlt)}<span class="pp-tile__name">${esc(p.name)}</span><span class="pp-tile__stats">${p.level != null ? `Lv ${esc(p.level)}` : ""}${(p.stats || []).filter((x) => x.label !== "Slots" && x.label !== "Lv").slice(0, 3).map((x) => ` · ${esc(x.label)} ${esc(x.value)}`).join("")}</span>${p.price != null ? `<span class="pp-tile__price"${p.crafted ? ' title="Cheaper to craft yourself: ingredients at market price plus the crafting fee"' : ""}>${p.crafted ? "⚒ " : ""}${esc(meso(p.price))}</span>` : ""}</button>`;
    }).join("") + (list.length > limit ? `<button type="button" class="btn btn--sm pp-more" data-more>Show ${Math.min(120, list.length - limit)} more (${list.length - limit} left)</button>` : "") || `<p class="empty">No pieces match. Widen the level, gender or job, or press Reset.</p>`;
  };
  const hint = () => { const h = $("#pp-hint"); const room = grid.scrollHeight - grid.clientHeight; const more = room - grid.scrollTop > 4; h.textContent = !room ? "" : more ? "↓ scroll for more pieces" : "↑ end of the list: scroll up for the first pieces"; };
  grid.addEventListener("scroll", hint, { passive: true });
  grid.addEventListener("error", (e) => { const i = e.target; if (i && i.tagName === "IMG" && i.dataset.alt && i.src !== i.dataset.alt) i.src = i.dataset.alt; }, true);   // a picture that is missing is swapped for its second source
  const baseDraw = drawList;
  drawList = function (r) { baseDraw(r); requestAnimationFrame(hint); };
  drawList();

  // filters: refresh the list as you type (no rebuild, so focus stays); tell the app so it can remember them
  let t = null;
  const filtersChanged = () => { drawList(); clearTimeout(t); t = setTimeout(() => o.onFilter?.(read()), 250); };
  host.querySelectorAll(".pp-lv1, .pp-lv2").forEach((x) => { x.addEventListener("input", filtersChanged); x.addEventListener("change", filtersChanged); });
  host.querySelector(".pp-jobs").addEventListener("click", (e) => { const b = e.target.closest("[data-job]"); if (!b) return; b.classList.toggle("is-on"); b.setAttribute("aria-pressed", String(b.classList.contains("is-on"))); filtersChanged(); });
  host.querySelector(".pp-sorts").addEventListener("click", (e) => { const b = e.target.closest("[data-sort]"); if (!b) return; if (sortKey === b.dataset.sort) sortDir = -sortDir; else { sortKey = b.dataset.sort; sortDir = 1; } markSort(); filtersChanged(); });
  $(".pp-reset").addEventListener("click", () => { host.querySelectorAll(".pp-jobs [data-job]").forEach((b) => { b.classList.add("is-on"); b.setAttribute("aria-pressed", "true"); }); $(".pp-lv1").value = ""; $(".pp-lv2").value = ""; filtersChanged(); });
  $(".pp-cat").addEventListener("change", (e) => { cat = e.target.value; drawList(); o.onCategory?.(cat); });
  qi.addEventListener("input", () => { drawList(); o.onQuery?.(qi.value); });
  grid.addEventListener("click", (e) => { if (e.target.closest("[data-more]")) { limit += 120; drawList(false); return; } const tl = e.target.closest(".pp-tile"); if (tl) o.onWear?.(tl.dataset.slot, tl.dataset.id); });
  host.querySelector(".pp-look")?.addEventListener("click", (e) => { const b = e.target.closest("[data-look]"); if (b) { o.onSelect?.(b.dataset.look); o.onCategory?.(b.dataset.look); } });
  $(".pp__rows").addEventListener("click", (e) => {
    const x = e.target.closest("[data-clear]"); if (x) { o.onClear?.(x.dataset.clear); return; }
    const r = e.target.closest(".pp-row"); if (r) { if (r.classList.contains("is-disabled")) { o.onEnable?.(r.dataset.slot); return; } o.onSelect?.(r.dataset.slot); o.onCategory?.(r.dataset.slot); }
  });
  $(".pp__rows").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".pp-row")) { e.preventDefault(); e.target.click(); } });
  if (o.keepFocus) { qi.focus(); const n = qi.value.length; qi.setSelectionRange(n, n); }
}
