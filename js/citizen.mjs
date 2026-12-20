// The player's citizenship and crafting levels, kept per browser and shared by every app (Sin Builder, Scroll Lab, hub pages).
// Only the saved choice lives here. The tables (towns, grades, discounts) and the NPC shop prices come from the hub:
// /api/citizen-tables and /api/npc-prices.
const KEY = "msc.citizen.v1";
export const DEFAULT_CITIZEN = { town: "Kerning City", grade: 4, discountPct: null, craft: {} };   // Recognized Guest in Kerning City
export function getCitizen() { try { return { ...DEFAULT_CITIZEN, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { return { ...DEFAULT_CITIZEN }; } }
export function setCitizen(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage blocked */ } }
/** Cheapest NPC shop price per item the citizen can really pay: { "<lower case name>": { price, name, shop, town, rank } }. The hub works it out. */
export async function loadNpcPrices(c = getCitizen()) {
  const q = new URLSearchParams({ town: c.town || "", grade: String(c.grade ?? 0), discount: c.discountPct == null ? "" : String(c.discountPct) });
  const r = await fetch(`/api/npc-prices?${q}`);
  if (!r.ok) throw new Error(`npc prices: hub answered ${r.status}`);
  return (await r.json()).prices || {};
}
/** Wires the citizen box (shared/js/citizen-box.mjs): a change is saved, then onChange(citizen) runs. */
export function bindCitizenBox(host, onChange) {
  host.addEventListener("change", (e) => {
    const t = /** @type {any} */ (e.target), c = getCitizen();
    if (t.dataset.cz) c[t.dataset.cz] = t.dataset.cz === "town" ? t.value : t.value === "" ? null : Number(t.value);
    else if (t.dataset.craft) c.craft = { ...(c.craft || {}), [t.dataset.craft]: Number(t.value) || 0 };
    else return;
    setCitizen(c); onChange?.(c);
  });
}
