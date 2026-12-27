// Furniture of a floor plan: a piece record to footprint and 3D solids, rotating, moving and naming. Pure: no DOM.
// Piece: { id, name, x, y, width, depth, height, rotation, z, kind, material }. Shapes come from furniture-models.mjs.
import { MATERIALS, KINDS3D, partsOf } from "./furniture-models.mjs";

/** A piece whose underside is higher than this (mm) hangs on the wall: dashed in 2D. */
export const MOUNTED_ABOVE = 100;
export const isMounted = (p) => (p.z ?? 0) > MOUNTED_ABOVE;
const SIDES = 12;

export const hasKind = (k) => Object.hasOwn(KINDS3D, k);
export const hasMaterial = (m) => Object.hasOwn(MATERIALS, m);
export const materialOfKind = (kind) => (hasMaterial(KINDS3D[kind]?.material) ? KINDS3D[kind].material : Object.keys(MATERIALS)[0]);
/** A stored piece with every field: old pieces have no z, kind or material. */
export function withDefaults(p) {
  const kind = hasKind(p.kind) ? p.kind : "box";
  return { ...p, z: p.z ?? 0, kind, material: hasMaterial(p.material) ? p.material : materialOfKind(kind) };
}

/** A point of the piece (x along its width, y along its depth, from its centre) on the plan. */
function placer({ x, y, rotation = 0 }) {
  const a = (rotation * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return (lx, ly) => [x + lx * c - ly * s, y + lx * s + ly * c];
}
/** Corners of the footprint: x, y is the centre, width along x before the rotation (degrees, counter-clockwise). The first edge is the front. */
export function boxCorners(piece) {
  const at = placer(piece), w = piece.width / 2, d = piece.depth / 2;
  return [at(-w, -d), at(w, -d), at(w, d), at(-w, d)];
}

/** The prisms of one piece; an upright cylinder is a 12-sided prism. */
export function solidsOfPiece(piece) {
  const p = withDefaults(piece), at = placer(p);
  return partsOf(p).map((part) => {
    const { x, y, z, w, d, h } = part;
    const poly = part.shape === "cyl"
      ? Array.from({ length: SIDES }, (_, i) => { const a = ((i + 0.5) * 2 * Math.PI) / SIDES; return at(x + w / 2 + (Math.cos(a) * w) / 2, y + d / 2 + (Math.sin(a) * d) / 2); })
      : [at(x, y), at(x + w, y), at(x + w, y + d), at(x, y + d)];
    return { poly, z0: p.z + z, z1: p.z + z + h, kind: "furniture", id: p.id, color: ("color" in part ? String(part.color) : null) ?? MATERIALS[part.material] ?? MATERIALS[p.material] };
  });
}
export const pieceColor = (p) => MATERIALS[withDefaults(p).material];

/** Degrees kept in (-180, 180]. */
export const turned = (rotation, by) => { const r = ((((rotation + by) % 360) + 360) % 360); return r > 180 ? r - 360 : r; };
/** Where an arrow key moves a piece (plan y points up), or null. 10 mm, with Shift 100 mm. */
export function nudge(piece, key, shift = false) {
  const step = shift ? 100 : 10;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key];
  return d ? { x: Math.round(Number(piece.x) + d[0] * step), y: Math.round(Number(piece.y) + d[1] * step) } : null;
}
/** A name not yet used in the room: "Shelf" to "Shelf 2", "Shelf 3". */
export function copyName(name, taken) {
  const used = new Set(taken.map((n) => n.trim().toLowerCase())), base = name.replace(/ \d+$/, "").slice(0, 74);
  let n = 2;
  while (used.has(`${base} ${n}`.toLowerCase())) n++;
  return `${base} ${n}`;
}

const DUTCH = {
  white: "wit", oak: "eiken", walnut: "walnoot", wood: "hout", black: "zwart", grey: "grijs", gray: "grijs", steel: "staal", chrome: "chroom",
  glass: "glas", mirror: "spiegel", red: "rood", blue: "blauw", green: "groen", beige: "beige", brown: "bruin", fabric: "stof", ceramic: "keramiek",
  plastic: "kunststof", copper: "koper", brass: "messing", stone: "steen", tile: "tegel", screen: "scherm", leather: "leer", concrete: "beton",
};
/** A readable material name from its id ("dark-grey" to "dark grey"), Dutch where the words are known. */
export const materialLabel = (id, lang = "en") => String(id).split("-").map((w) => (lang === "nl" ? DUTCH[w] ?? w : w)).join(" ");
export const materialIds = () => Object.keys(MATERIALS);
export const kindIds = () => Object.keys(KINDS3D);
export const kindLabel = (id, lang = "en") => KINDS3D[id]?.label?.[lang] ?? KINDS3D[id]?.label?.en ?? id;
export const kindDefaults = (id) => { const k = KINDS3D[id], [width, depth, height] = k.size; return { width, depth, height, z: k.z ?? 0, material: materialOfKind(id) }; };
