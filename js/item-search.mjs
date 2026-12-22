// Item search picker (T8): type part of an item's name or its id, pick one of the hits.
// Asks the hub's compact search index (GET /api/items/search?q=&limit=, small hits { id, name, category }), never the whole item list.
// mountItemSearch(host, { onPick(hit), limit = 8, minChars = 2, delay = 200, placeholder, label, find }) -> { clear(), destroy() }
//   find(q, limit) -> Promise<hit[]> is for tests and other sources; the default calls the hub.
// Accessible combobox: the input owns a listbox (aria-controls, aria-activedescendant); arrows move, Enter picks, Escape closes.
// Drawn with lit-html via view.mjs. A newer answer replaces an older one (a late reply to an old query is dropped); a failed search says so on the line.
import { html, nothing, draw } from "./view.mjs";
import { hub } from "./hub.mjs";

/** @param {string} q @param {number} limit @returns {Promise<{ id: number, name: string, category?: string }[]>} */
export const searchItems = async (q, limit) => {
  const j = await hub(`/api/items/search?q=${encodeURIComponent(q)}&limit=${limit}`, { ttl: 30000 });
  return Array.isArray(j?.items) ? j.items : Array.isArray(j) ? j : [];
};

let seq = 0;
/** @param {HTMLElement} host @param {{ onPick: (hit: any) => void, limit?: number, minChars?: number, delay?: number, placeholder?: string, label?: string, find?: typeof searchItems }} o */
export function mountItemSearch(host, { onPick, limit = 8, minChars = 2, delay = 200, placeholder = "Find an item by name or id", label = "Find an item", find = searchItems }) {
  const uid = "isr" + ++seq;
  let hits = [], active = -1, open = false, busy = false, error = "", asked = 0, q = "", timer = /** @type {any} */ (0);
  const pick = (h) => { open = false; q = ""; hits = []; active = -1; view(); onPick(h); };
  const run = async () => {
    const mine = ++asked;
    if (q.trim().length < minChars) { hits = []; open = false; busy = false; return view(); }
    busy = true; error = ""; view();
    try { const r = await find(q.trim(), limit); if (mine !== asked) return; hits = r.slice(0, limit); active = hits.length ? 0 : -1; open = true; }
    catch (e) { if (mine !== asked) return; hits = []; open = false; error = e?.message || "Search failed"; }
    busy = false; view();
  };
  const onInput = (e) => { q = e.target.value; clearTimeout(timer); timer = setTimeout(run, delay); };
  const onKey = (e) => {
    if (e.key === "Escape") { open = false; view(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!hits.length) return; e.preventDefault(); open = true; active = (active + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length; view(); return; }
    if (e.key === "Enter" && open && hits[active]) { e.preventDefault(); pick(hits[active]); }
  };
  function view() {
    draw(html`<div class="item-search">
      <label class="field"><span class="field__label">${label}</span>
        <input type="search" role="combobox" autocomplete="off" aria-expanded=${open ? "true" : "false"} aria-controls=${uid + "-list"} aria-autocomplete="list"
          aria-activedescendant=${open && active >= 0 ? `${uid}-${active}` : nothing} placeholder=${placeholder} .value=${q} @input=${onInput} @keydown=${onKey}></label>
      <p class="small muted" role="status" aria-live="polite">${error || (busy ? "Searching..." : open && !hits.length ? "No item matches." : "")}</p>
      <ul id=${uid + "-list"} role="listbox" aria-label=${label} ?hidden=${!open || !hits.length}>
        ${hits.map((h, i) => html`<li id=${`${uid}-${i}`} role="option" class=${"pick-opt" + (i === active ? " is-active" : "")} aria-selected=${i === active ? "true" : "false"}
          @mousedown=${(e) => { e.preventDefault(); pick(h); }}>${h.name} <small class="muted">${h.category || ""} #${h.id}</small></li>`)}
      </ul></div>`, host);
  }
  view();
  return { clear() { q = ""; hits = []; open = false; view(); }, destroy() { clearTimeout(timer); asked++; host.replaceChildren(); } };
}
