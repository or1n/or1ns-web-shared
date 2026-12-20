// Clean stat variants of one equip (below average, base, above average) and what each is worth to buy, scroll and resell.
// One panel for the hub, Scroll Lab and the Sin Builder. The maths lives in the hub (formulas/scroll/variants.mjs, engine.mjs);
// the data comes from the hub's /api/variants (every scan of 30 days + every sale with stats, base stats from cozy.markets and meowdb.com),
// /api/listings (the item's price per slots and stat) and the scroll set with today's scroll prices (scrolls-catalog.mjs).
import { hub } from "./hub.mjs";
import { fmt, meso } from "./bento.mjs";
import { html, draw } from "./view.mjs";
import { tableView } from "./table-view.mjs";
import { scrollMarket } from "./scroll-market.mjs";
import { scrollSet, usable, norm, FAMILY, STAT_LABEL } from "./scrolls-catalog.mjs";
import { buildMarket, buildCost, cleanListings, strictMarket } from "/formulas/scroll/engine.mjs";
import { npcPricesFor, getCitizen } from "/formulas/npc.mjs";
import { variantRoutes, soldAwareMarket } from "/formulas/scroll/variants.mjs";

const SLOT = { claw: "claw", dagger: "dagger", bow: "bow", crossbow: "crossbow", spear: "spear", polearm: "polearm", wand: "wand", staff: "staff", shield: "shield",
  gloves: "gloves", cape: "cape", earring: "earring", hat: "hat", top: "top", bottom: "bottom", overall: "overall", shoes: "shoes" };
const catalogStat = (k) => (k === "critDamage" ? "critDmg" : k);
let SCROLLS = null, CAL = null;
// states with no sale of their own: asks times the category's sold/ask ratio (the item-wide one is skewed by its most-listed states)
const sellFactor = (item) => CAL?.priors?.[item.category] ?? CAL?.priors?._all ?? 1;
async function scrollData() {
  if (!SCROLLS) SCROLLS = (async () => { const hubScrolls = (await hub("/api/items?category=Scrolls&limit=500&fields=id,name,usual", { ttl: 60000 })).items || []; let market = null; try { market = await scrollMarket(hubScrolls); } catch { /* usual prices then */ }
    // odds and gains: henesys.gg item pages (scrolls.json) and the workbook rows (sin.json), the same files Scroll Lab reads
    let facts = {}, kbRows = [];
    try { const f = await (await fetch("/data/knowledge/scrolls.json", { cache: "no-store" })).json(); facts = Object.fromEntries(f.scrolls.map((x) => [norm(x.name), x])); } catch { /* optional */ }
    try { kbRows = (await (await fetch("/data/knowledge/sin.json", { cache: "no-store" })).json()).scrolls || []; } catch { /* optional */ }
    // some Lesser scrolls are cheaper at an NPC shop: the cheaper of the two is used, as in Scroll Lab and the Sin Builder
    let npc = null; try { npc = npcPricesFor((await hub("/api/npc-shops", { ttl: 600000 })).shops || [], getCitizen()); } catch { /* no shop data */ }
    return { hubScrolls, market, facts, kbRows, npc }; })();
  return SCROLLS;
}

/** Stats to show: those the base item has a scroll family for, plus the slot's damage scroll stats (gloves: W.ATK and crit rate, earrings: crit damage). */
const DAMAGE = ["watk", "matk", "critRate", "critDamage", "luk", "dex", "str", "int"];
function statsToShow(slot, books) {
  const fam = Object.keys(FAMILY[slot] || {}).map((k) => (k === "critDmg" ? "critDamage" : k));
  return [...new Set([...Object.keys(books).filter((k) => fam.includes(k)), ...fam.filter((k) => DAMAGE.includes(k))])];
}

/** Render into host. opts: { itemId, slot (optional, else from the item's category), target (optional stat target), stats (optional list), scrolls (optional: the app's own usable scroll set for a single stat) } */
// which clean variants to show (below average, base, above average): kept per browser, the same in every app
const KINDS = [["below", "Below average"], ["base", "Base"], ["above", "Above average"]];
const shown = () => { try { return { below: true, base: true, above: true, ...(JSON.parse(localStorage.getItem("variant-panel.show")) || {}) }; } catch { return { below: true, base: true, above: true }; } };
const kindOf = (r) => (r.delta < 0 ? "below" : r.delta > 0 ? "above" : "base");
export async function mountVariantPanel(host, opts = {}) {
  const { itemId, slot = null, target = null, stats = null, scrolls = null } = opts;
  if (!host || !itemId) return;
  host.onchange = (e) => { const k = e.target.closest?.("[data-vkind]")?.dataset.vkind; if (!k) return; const v = shown(); v[k] = e.target.checked; try { localStorage.setItem("variant-panel.show", JSON.stringify(v)); } catch { /* private */ } mountVariantPanel(host, opts); };
  draw(html`<p class="small muted">Reading every clean listing and sale…</p>`, host);
  try {
    if (!CAL) { try { CAL = await hub("/api/market-calibration", { ttl: 600000 }); } catch { CAL = {}; } }
    const [first, sc] = await Promise.all([hub(`/api/variants?item_id=${itemId}&obs=1`, { ttl: 60000 }), scrollData()]);
    const sl = (FAMILY[slot] ? slot : null) || SLOT[String(first.item.category || "").toLowerCase()] || null;
    const want = stats || statsToShow(sl, first.books);
    const books = { ...first.books };
    for (const k of want) if (!books[k]) books[k] = (await hub(`/api/variants?item_id=${itemId}&stat=${k}`, { ttl: 60000 })).books[k];
    // resale prices from the same 30 days of asks the variants come from (each listing once), not only the latest scan
    const rows = (first.obs || []).filter((o) => o.kind === "ask").map((o) => ({ price: o.price, slots: o.slots, stats: o.stats }));
    const parts = [];
    for (const k of want) {
      const book = books[k]; if (!book) continue;
      const set = scrolls ? scrolls : sl ? usable(scrollSet({ slot: sl, stat: catalogStat(k), hubScrolls: sc.hubScrolls, market: sc.market, facts: sc.facts, kbRows: sc.kbRows, npc: sc.npc })) : [];
      const statRows = book.base === 0 ? rows.map((r) => (Number.isFinite(r.stats?.[k]) || !Number.isFinite(r.slots) ? r : { ...r, stats: { ...r.stats, [k]: 0 } })) : rows;
      // resale as Scroll Lab values it: outliers fenced out, a sale pays what sales showed against asks, unlisted states only at the NPC price
      const kept = cleanListings(statRows, { stat: k }).kept;
      const asked = strictMarket(buildMarket(kept, { stat: k, maxSlots: book.slots, minListings: 3, sellFactor: sellFactor(first.item) }), { npc: Number(first.base.npc_price) || 0, scrolls: set });
      const sold = (first.obs || []).filter((o) => o.kind === "sold").map((o) => ({ price: o.price, slots: o.slots, stats: book.base === 0 && !Number.isFinite(o.stats?.[k]) ? { ...o.stats, [k]: 0 } : o.stats }));
      const market = soldAwareMarket(asked, sold, { stat: k });
      const routes0 = set.length ? variantRoutes({ book, scrolls: set, market }) : book.variants.map((v) => ({ ...v, buy: v.price }));
      const fin = (x) => (Number.isFinite(x) ? x : null);
      const routes = routes0.map((r) => ({ ...r, value: fin(r.value), profit: fin(r.profit), firsts: (r.firsts || []).map((f) => ({ ...f, profit: fin(f.profit) })) }));
      let reach = null;
      if (target != null && set.length) {
        const starts = [...book.variants.map((v) => ({ ...v, s: book.slots })), ...(book.scrolled || [])].filter((v) => v.price > 0).map((v) => ({ s: v.s, g: v.g, price: v.price, min: v.askMin ?? v.price }));   // clean, partly or fully scrolled: whichever is cheapest
        reach = starts.length ? buildCost({ starts, scrolls: set, market, target }) : null;
      }
      const name = STAT_LABEL[catalogStat(k)] || k;
      /** @type {{ key: string, label: string, num?: boolean, title?: string, value?: (r: any) => unknown, cell: (r: any) => unknown }[]} */
      const cols = [
        { key: "delta", label: "Variant", cell: (r) => html`${r.label} <span class="muted">${name} ${r.g} (${r.delta > 0 ? "+" : ""}${r.delta})</span>` },
        { key: "asks", label: "Asks / sold", num: true, value: (r) => r.asks + r.sold, cell: (r) => `${r.asks} / ${r.sold}` },
        { key: "buy", label: "Buy at", num: true, title: "Cheap end (25th percentile) of the clean asks; with no ask, the median sale", cell: (r) => (r.buy != null ? meso(r.buy) : "—") },
      ];
      if (set.length) cols.push(
        { key: "value", label: "Worth after plan", num: true, title: "Expected sale after the best scroll plan: failed slots resold or scrolled on, items lost to chaos counted", cell: (r) => (r.value != null ? meso(r.value) : "—") },
        { key: "profit", label: "Flip profit", num: true, cell: (r) => (r.profit != null ? html`<span class=${r.profit >= 0 ? "text-good" : "text-warn"}>${meso(r.profit)}</span>` : "—") },
        { key: "gain", label: `Expected +${name}`, num: true, cell: (r) => (r.gain != null ? fmt(r.gain, 1) : "—") },
        { key: "firstScroll", label: "Slot 1", title: "Each scroll on the first slot, then the best plan; best first", value: (r) => r.firsts?.[0]?.profit, cell: (r) => (r.firsts?.length ? r.firsts.slice(0, 4).map((f, i) => html`${i ? html`<br>` : ""}${f.scroll}: ${f.profit != null ? meso(f.profit) : "—"}`) : r.firstScroll || "") },
      );
      const fixR = (r) => ({ ...r, value: fin(r.value), profit: fin(r.profit), firsts: (r.firsts || []).map((f) => ({ ...f, profit: fin(f.profit) })) });
      const scr = (book.scrolled || []).filter((v) => v.price > 0);
      const scrRoutes = (set.length ? variantRoutes({ book, scrolls: set, market, rows: scr }) : scr.map((v) => ({ ...v, buy: v.price }))).map(fixR);
      const scrCols = [{ key: "s", label: "State", num: true, value: (r) => r.s * 1000 + r.g, cell: (r) => `${r.label}: ${name} ${r.g}, ${r.s}/${book.slots} slots left` }, ...cols.slice(1)];
      parts.push(html`<h4>${name} <span class="small muted">base ${book.base}, ${book.slots} slots; market showed ${book.range ? `${book.range.min >= 0 ? "+" : ""}${book.range.min} to +${book.range.max}` : "no clean item"}</span></h4>
        ${tableView({ columns: cols, rows: routes.filter((r) => shown()[kindOf(r)]), sort: { key: "delta", dir: 1 }, empty: "No clean item of the variants you picked was listed or sold in 30 days." })}
        ${book.doubtful?.length ? html`<p class="small muted">Left out as clean: ${book.doubtful.map((d) => `${name} ${d.g} (${d.n}×)`).join(", ")}: no roll in between was ever seen, so their slot count is most likely read wrong.</p>` : ""}
        ${scrRoutes.length ? html`<details class="more"><summary>Partly and fully scrolled: ${scrRoutes.length} states to start from</summary>${tableView({ columns: scrCols, rows: scrRoutes, sort: { key: set.length ? "profit" : "s", dir: -1 }, filters: false })}</details>` : ""}
        ${set.length ? html`<p class="small muted">Scrolls: ${set.map((s) => `${s.label} +${s.gain} at ${meso(s.price)}${s.destroyOnFail ? ` (${Math.round(s.destroyOnFail * 100)}% lost on fail)` : ""}`).join(", ")}.</p>` : html`<p class="small muted">No priced scroll for this slot and stat yet.</p>`}
        ${reach ? html`<p class="small">Cheapest way to own ${name} ≥ ${target}: start from ${name} ${reach.start.g} with ${reach.start.s} slots left (${meso(reach.start.price)}), expected net cost ${meso(reach.cost)}.</p>` : ""}`);
    }
    const v = shown(), pick = html`<div class="filters" role="group" aria-label="Show variants">${KINDS.map(([k, l]) => html`<label class="chip"><input type="checkbox" data-vkind=${k} .checked=${!!v[k]}> ${l}</label>`)}</div>`;
    draw(html`${pick}<p class="small muted">${first.item.name}: ${first.observations.asks} asks (30 days) and ${first.observations.sold} sales with stats. Base stats from ${[...new Set(Object.values(first.baseSource))].join(" + ") || "no item data"}.</p>${parts.length ? parts : html`<p class="empty">No stat with a clean variant or a scroll family.</p>`}`, host);
  } catch (e) { draw(html`<p class="empty">Variants need the hub: ${e.message || e}</p>`, host); }
}
