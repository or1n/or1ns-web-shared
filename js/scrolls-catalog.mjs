// Which scrolls exist for which slot and stat, their odds and what they cost. Pure functions.
// Odds per tier are the same for every scroll family (Lesser 100%, Intermediate 60%, Greater 10%); a Chaos scroll is
// 10% and, on failure, destroys the item with the chance henesys.gg's item pages state (50%). Gains differ per family: known ones come from the
// knowledge file (workbook); unknown ones stay empty until you enter them, they are never guessed.

export const TIERS = [
  { tier: "lesser", label: "Lesser", success: 1, destroyOnFail: 0 },
  { tier: "intermediate", label: "Intermediate", success: 0.6, destroyOnFail: 0 },
  { tier: "greater", label: "Greater", success: 0.1, destroyOnFail: 0 },
  { tier: "chaos", label: "Chaos", success: 0.1, destroyOnFail: 0.5 },
];

// The hub's scroll item name before ": <Tier>", per slot and stat.
export const FAMILY = {
  claw: { watk: "Claw Attack" },
  dagger: { watk: "Dagger Attack" }, bow: { watk: "Bow Attack" }, crossbow: { watk: "Crossbow Attack" }, spear: { watk: "Spear Attack" }, polearm: { watk: "Polearm Attack" },
  ohsword: { watk: "One-Handed Sword Attack" }, ohaxe: { watk: "One-Handed Axe Attack" }, ohblunt: { watk: "One-Handed Blunt Weapon Attack" },
  thsword: { watk: "Two-handed Sword Attack" }, thaxe: { watk: "Two-handed Axe Attack" }, thblunt: { watk: "Two-handed Blunt Weapon Attack" },
  wand: { matk: "Wand Magic Attack" }, staff: { matk: "Staff Magic Attack" },
  shield: { acc: "Shield Accuracy", wdef: "Shield DEF" },
  gloves: { watk: "Gloves Attack", matk: "Gloves Magic Attack", acc: "Gloves Accuracy", critRate: "Gloves Crit. Rate" },
  cape: { dex: "Cape DEX", luk: "Cape LUK", str: "Cape STR", int: "Cape INT", acc: "Cape Accuracy", wdef: "Cape Weapon Def.", mdef: "Cape Magic Def." },
  earring: { dex: "Earring DEX", luk: "Earring LUK", str: "Earring STR", int: "Earring INT", critDmg: "Earring Crit. Damage", avoid: "Earring Evasion" },
  hat: { acc: "Hat Accuracy", hp: "Hat HP", mp: "Hat MP" },
  top: { wdef: "Topwear DEF", hp: "Topwear HP", mp: "Topwear MP" },
  bottom: { wdef: "Bottomwear DEF", hp: "Bottomwear HP", mp: "Bottomwear MP" },
  overall: { wdef: "Overall Armor DEF", dex: "Overall Armor DEX", int: "Overall Armor INT", luk: "Overall Armor LUK", str: "Overall Armor STR" },
  shoes: { avoid: "Shoes Evasion", jump: "Shoes Jump", speed: "Shoes Speed" },
  pet: { jump: "Pet Equip Jump", speed: "Pet Equip Speed" },
};
export const STAT_LABEL = { watk: "W.ATK", matk: "M.ATK", luk: "LUK", dex: "DEX", str: "STR", int: "INT", critRate: "Crit rate", critDmg: "Crit damage", acc: "Accuracy", avoid: "Avoid", wdef: "W.DEF", mdef: "M.DEF", hp: "HP", mp: "MP", jump: "Jump", speed: "Speed" };
// Which scroll stats matter. Scroll Lab (merching) looks at attack, crit, the four stats, accuracy, speed and jump;
// the Sin Builder only at what a thief builds on: LUK, DEX, accuracy (to hit), crit rate, crit damage, weapon attack, and jump on shoes.
export const LAB_STATS = ["watk", "matk", "critDmg", "critRate", "luk", "dex", "int", "str", "acc", "speed", "jump"];
export const SIN_STATS = ["watk", "critDmg", "critRate", "luk", "dex", "acc", "jump", "speed", "avoid"];
export const statsFor = (slot, mode = "lab") => Object.keys(FAMILY[slot] || {}).filter((k) => (mode === "sin" ? SIN_STATS : LAB_STATS).includes(k));

import { scrollPrice } from "./scroll-market.mjs";
export const norm = (s) => String(s).replace(/ price$/i, "").trim().toLowerCase();

/**
 * The scroll set for a slot and stat. hubScrolls = items of the hub's Scrolls category ([{ id, name, usual }]),
 * kbRows = knowledge-file scroll rows, custom = { "<slot>.<stat>.<tier>": { price, gain, success } } from the user.
 */
export function scrollSet({ slot, stat, hubScrolls = [], kbRows = [], custom = {}, facts = {}, market = null, npc = null }) {
  const family = FAMILY[slot]?.[stat];
  const out = [];
  for (const t of TIERS) {
    const id = `${slot}.${stat}.${t.tier}`;
    const kb = kbRows.find((r) => r.slot === slot && r.stat === stat && r.tier === t.tier);
    const hubItem = family ? hubScrolls.find((h) => norm(h.name) === norm(`${family} Scroll: ${t.label}`)) : null;
    const c = custom[id] || {};
    const fact = family ? facts[norm(`${family} Scroll: ${t.label}`)] : null;   // henesys.gg item page: success rate, gain, destroy chance
    const mk = market && hubItem ? scrollPrice(market.get(hubItem.id), hubItem.usual) : null;
    let price = c.price != null ? c.price : mk ? mk.price : hubItem?.usual ?? kb?.price ?? null;
    // some Lesser scrolls are sold by NPCs, often below the market: the cheaper of the two is used
    const shop = c.price == null && family && npc ? npc[norm(`${family} Scroll: ${t.label}`)] : null;
    const useShop = !!shop && (price == null || shop.price < price);
    if (useShop) price = shop.price;
    const gain = c.gain != null ? c.gain : fact?.gain ?? kb?.gain ?? null;
    const success = c.success != null ? c.success : fact?.success ?? kb?.success ?? t.success;
    out.push({
      id, tier: t.tier, label: `${t.label} ${Math.round(success * 100)}%`, success, gain, price, destroyOnFail: c.destroyOnFail ?? fact?.destroyOnFail ?? t.destroyOnFail,
      book: c.price == null && !useShop && market && hubItem ? market.get(hubItem.id)?.book ?? null : null,   // the asks behind a market price: a big order walks up it
      hubId: hubItem?.id ?? null, hubPrice: hubItem?.usual ?? null, marketNote: c.price != null ? "your price" : useShop ? `NPC shop: ${shop.shop}, ${shop.town}${shop.rank ? " (" + shop.rank + "+)" : ""}` : mk?.note ?? null, npc: shop ? { price: shop.price, shop: shop.shop, town: shop.town, rank: shop.rank } : null, available: c.price != null ? true : useShop ? true : mk ? mk.available : price != null, listedNow: market && hubItem ? market.get(hubItem.id)?.n ?? null : null, cheapest: market && hubItem ? market.get(hubItem.id)?.min ?? null : null, kbPrice: kb?.price ?? null,
      source: c.price != null || c.gain != null ? "your value" : mk && !mk.available ? "not available: " + mk.note : fact ? (fact.source === "game client" ? "game client" : "henesys.gg item page") + (hubItem?.usual != null ? " + cozy.markets price" : "") : hubItem?.usual != null ? "hub (cozy.markets usual price)" : kb ? kb.source : "no data yet",
      status: c.price != null || c.gain != null ? "assumption" : fact ? "site data" : hubItem?.usual != null && kb ? "site data" : kb ? kb.status : "unverified",
    });
  }
  return out;
}
const GAME_STAT = { critRate: "crit", critDmg: "crit_dmg" };
/** Scroll facts from the game client (hub /api/game/scrolls: success and destroy in %, stats with the game's names) laid over `facts`.
 *  Success and the destroy chance on failure come from the client for every tier; the gain too, except for Chaos, whose client value
 *  is not the average of its random gain (there the old fact stays). Returns a new facts map keyed by norm(name). */
export function gameScrollFacts(gameScrolls = [], facts = {}) {
  const out = { ...facts };
  for (const g of gameScrolls) {
    if (!g?.name || !Number.isFinite(g.success)) continue;
    const k = norm(g.name), old = out[k] || {}, chaos = /: chaos$/i.test(g.name), fail = 100 - g.success;
    const stats = Object.fromEntries(Object.entries(g.stats || {}).map(([s, v]) => [Object.keys(GAME_STAT).find((x) => GAME_STAT[x] === s) || s, v]));
    const vals = Object.values(stats).filter(Number.isFinite);
    out[k] = { ...old, name: g.name, success: g.success / 100, destroyOnFail: fail > 0 ? Math.min(1, (g.destroy || 0) / 100) : 0,
      gain: chaos ? old.gain ?? null : vals.length === 1 ? vals[0] : old.gain ?? null, stats, game_id: g.game_id, source: "game client" };
  }
  return out;
}
/** Only scrolls the maths can use: price and gain known. */
export const usable = (set) => set.filter((s) => s.price != null && s.gain != null && s.gain > 0);
