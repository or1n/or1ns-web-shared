// Generic furniture and fixture shapes for the floor plan viewer: each kind is a set of boxes and upright cylinders. Pure: no DOM.
// Local frame in mm: x along the width (centred), y along the depth (centred, the front is at -depth/2), z from the bottom.
// Default sizes are typical catalogue sizes; z is the usual height of the underside above the floor.
import { kit } from "./furniture-kit.mjs";
import { KITCHEN } from "./furniture-kitchen.mjs";
import { BATH } from "./furniture-bath.mjs";
import { LIVING } from "./furniture-living.mjs";

export const MAX_PARTS = 60;

export const MATERIALS = {
  white: "#ecebe7", cream: "#e4ddcc", "light-wood": "#d8c8b4", oak: "#b98d5b", walnut: "#6e4b32", black: "#232323",
  grey: "#8d9093", steel: "#b9bec2", chrome: "#d3d8dc", copper: "#b06f47", granite: "#8f8781", glass: "#7f9aa8",
  mirror: "#c6d6de", screen: "#1b2a44", red: "#b5262b", blue: "#2f6fae", green: "#4f7a52", sage: "#8f9d7e",
  brown: "#8a5a36", "fabric-grey": "#9b9a98", "fabric-dark": "#3b3d45", ceramic: "#f4f4f1", tile: "#e6e2d8", grout: "#a9a59b",
};

const k3 = (en, nl, size, material = "white", z = 0) => ({ label: { en, nl }, size, material, z });

/** size is [width, depth, height] in mm. */
export const KINDS3D = {
  box: k3("Box", "Blok", [600, 600, 600]),
  "base-cabinet": k3("Base cabinet", "Onderkast", [600, 600, 870], "light-wood"),
  "wall-cabinet": k3("Wall cabinet", "Bovenkast", [600, 350, 700], "light-wood", 1450),
  counter: k3("Countertop", "Werkblad", [1800, 620, 38], "granite", 870),
  sink: k3("Sink bowl", "Spoelbak", [450, 400, 180], "steel", 728),
  tap: k3("Tap", "Kraan", [160, 250, 320], "chrome", 908),
  pipes: k3("Pipes", "Leidingen", [180, 80, 600], "copper", 900),
  boiler: k3("Water heater", "Boiler", [450, 470, 900], "white", 1400),
  "wall-tiles": k3("Wall tiles", "Wandtegels", [1800, 10, 550], "tile", 908),
  rail: k3("Utensil rail", "Keukenstang", [800, 40, 180], "steel", 1250),
  "wall-bin": k3("Wall bin", "Hangende afvalbak", [260, 180, 350], "white", 950),
  hob: k3("Hob", "Kookplaat", [580, 510, 40], "black", 908),
  "shelf-board": k3("Shelf board", "Wandplank", [800, 250, 180], "oak", 1400),
  dishwasher: k3("Dishwasher", "Vaatwasser", [600, 600, 850]),
  hood: k3("Range hood", "Afzuigkap", [600, 480, 140], "steel", 1600),
  duct: k3("Exhaust duct", "Afvoerslang", [125, 125, 700], "white", 1700),
  fridge: k3("Fridge freezer", "Koel-vriescombinatie", [600, 660, 1850]),
  "open-rack": k3("Open rack", "Open rek", [600, 350, 1700]),
  washer: k3("Washing machine", "Wasmachine", [600, 600, 850]),
  dryer: k3("Dryer", "Droger", [600, 600, 850]),
  basin: k3("Washbasin", "Wastafel", [550, 420, 500], "ceramic", 470),
  vanity: k3("Basin cabinet", "Wastafelkast", [600, 350, 550], "white", 0),
  toilet: k3("Toilet", "Toilet", [370, 650, 800], "ceramic"),
  radiator: k3("Radiator", "Radiator", [1000, 100, 600], "white", 100),
  shower: k3("Shower set", "Doucheset", [300, 350, 1300], "chrome", 800),
  desk: k3("Desk", "Bureau", [1600, 800, 750], "walnut"),
  monitor: k3("Monitor", "Monitor", [610, 220, 450], "black", 750),
  "pc-tower": k3("Computer tower", "Computerkast", [220, 450, 470], "white"),
  chair: k3("Chair", "Stoel", [450, 500, 850], "oak"),
  "office-chair": k3("Office chair", "Bureaustoel", [620, 620, 1050], "brown"),
  "low-cabinet": k3("Low cabinet", "Laag dressoir", [1200, 400, 650]),
  turntable: k3("Turntable", "Platenspeler", [430, 360, 160], "black", 650),
  speaker: k3("Speaker", "Luidspreker", [220, 260, 900], "black"),
  tv: k3("Television", "Televisie", [1230, 250, 750], "black", 700),
  "wall-shelf": k3("Wall shelves", "Wandplanken", [600, 250, 1100], "oak", 900),
  sofa: k3("Sofa", "Bank", [2200, 950, 850], "brown"),
  "side-table": k3("Side table", "Bijzettafel", [450, 450, 550], "walnut"),
  "round-table": k3("Round table", "Ronde tafel", [800, 800, 450], "walnut"),
  bookcase: k3("Bookcase", "Boekenkast", [800, 350, 1700], "walnut"),
  "shoe-rack": k3("Shoe rack", "Schoenenrek", [800, 320, 700], "steel"),
  "coat-rack": k3("Coat rack", "Kapstok", [1000, 300, 1100], "walnut", 800),
  wardrobe: k3("Wardrobe", "Kledingkast", [1500, 600, 2000]),
  "mirror-wardrobe": k3("Mirror wardrobe", "Spiegelkast", [2000, 600, 2000]),
  bed: k3("Bed", "Bed", [1600, 2100, 1000], "fabric-grey"),
  nightstand: k3("Nightstand", "Nachtkastje", [450, 400, 550]),
  crate: k3("Crate", "Krat", [480, 350, 240], "black"),
  "door-stop": k3("Door stop", "Deurstopper", [60, 60, 100], "grey", 1000),
};

const BUILDERS = { ...KITCHEN, ...BATH, ...LIVING };

/**
 * The parts of a piece. Missing sizes and material come from the kind; an unknown kind is one box.
 * @param {{ kind?: string, width?: number, depth?: number, height?: number, material?: string }} piece
 * @returns {import("./furniture-kit.mjs").Part[]}
 */
export function partsOf({ kind = "box", width, depth, height, material } = {}) {
  const known = Object.hasOwn(KINDS3D, kind);
  const def = known ? KINDS3D[kind] : KINDS3D.box;
  const size = [width, depth, height].map((v, i) => (Number.isFinite(v) && v > 0 ? v : def.size[i]));
  const main = material && Object.hasOwn(MATERIALS, material) ? material : def.material;
  const k = kit(size[0], size[1], size[2], main);
  if (known && Object.hasOwn(BUILDERS, kind)) BUILDERS[kind](k);
  if (!k.parts.length) k.box(main, 0, size[0], 0, size[1], 0, size[2]);
  return k.parts.slice(0, MAX_PARTS);
}
