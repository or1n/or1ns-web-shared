// Cash equipment slots: which slot a game item goes in (from its game id), and the layout for equip-window.mjs. Pure.
// Cash ids: 100 hat, 101 face, 102 eye, 103 earring, 104 top, 105 overall, 106 bottom, 107 shoes, 108 gloves,
// 110 cape, 111 ring, 170 cash weapon, 500 pet, 180 pet equipment (id / 10000).
const PARTS = { 100: "hat", 101: "face", 102: "eye", 103: "ear", 104: "top", 105: "overall", 106: "bottom", 107: "shoes", 108: "gloves", 110: "cape", 111: "ring", 170: "weapon", 180: "petequip", 500: "pet" };

/** The slot kind of a game id (number, or the digits of "01007100"); "other" when it is none. */
export const partOf = (gameId) => PARTS[Math.floor(Number(gameId) / 10000)] || "other";

export const PART_LABELS = { hat: "Hats", face: "Face", eye: "Eyes", ear: "Earrings", top: "Tops", overall: "Overalls", bottom: "Bottoms", shoes: "Shoes", gloves: "Gloves", cape: "Capes", ring: "Rings", weapon: "Weapons", pet: "Pets", petequip: "Pet gear", other: "Other" };

export const CASH_LAYOUT = {
  ring:   { label: "RING",    col: 1, row: 1, part: "ring" },
  hat:    { label: "HAT",     col: 2, row: 1, part: "hat" },
  ring2:  { label: "RING",    col: 3, row: 1, part: "ring" },
  eye:    { label: "EYE ACC", col: 1, row: 2, part: "eye" },
  face:   { label: "FACE ACC", col: 2, row: 2, part: "face" },
  ear:    { label: "EAR ACC", col: 3, row: 2, part: "ear" },
  cape:   { label: "CAPE",    col: 1, row: 3, part: "cape" },
  top:    { label: "TOP",     col: 2, row: 3, part: "top" },
  weapon: { label: "WEAPON",  col: 3, row: 3, part: "weapon" },
  gloves: { label: "GLOVES",  col: 1, row: 4, part: "gloves" },
  bottom: { label: "BOTTOM",  col: 2, row: 4, part: "bottom" },
  shoes:  { label: "SHOES",   col: 2, row: 5, part: "shoes" },
};

/** Kinds that cannot be worn at the same time as `part` (an overall takes the top and the bottom). */
export const clashes = (part) => (part === "overall" ? ["overall", "top", "bottom"] : part === "top" || part === "bottom" ? [part, "overall"] : [part]);
/** How many of one kind fit at once; null = no limit (pets, pet gear, unknown things). */
export const capacity = (part) => (part === "ring" ? 2 : part === "pet" || part === "petequip" || part === "other" ? null : 1);
