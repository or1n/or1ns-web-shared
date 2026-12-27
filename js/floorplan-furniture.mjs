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

const CACHE_MAX = 2000, cache = new Map();
/** The prisms of one piece, kept until a field that shapes it changes; an upright cylinder is a 12-sided prism. */
export function solidsOfPiece(piece) {
  const key = ["id", "x", "y", "z", "width", "depth", "height", "rotation", "kind", "material"].map((k) => piece[k]).join("|");
  let found = cache.get(key);
  if (!found) {
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(key, (found = buildSolids(piece)));
  }
  return found;
}
function buildSolids(piece) {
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

// One entry per material id (a test keeps it complete).
const DUTCH = {
  white: "wit", cream: "crème", "light-wood": "licht hout", oak: "eiken", walnut: "walnoot", black: "zwart", grey: "grijs", steel: "staal", chrome: "chroom",
  copper: "koper", granite: "graniet", glass: "glas", mirror: "spiegelglas", screen: "beeldscherm", red: "rood", blue: "blauw", green: "groen", sage: "saliegroen",
  brown: "bruin", "fabric-grey": "grijze stof", "fabric-dark": "donkere stof", ceramic: "keramiek", tile: "tegel", grout: "voegmortel",
};
const ENGLISH = { "fabric-grey": "grey fabric", "fabric-dark": "dark fabric", "light-wood": "light wood" };
/** A readable material name from its id, in English or Dutch. */
export const materialLabel = (id, lang = "en") => (lang === "nl" ? DUTCH[id] : ENGLISH[id]) ?? String(id).split("-").join(" ");
export const materialIds = () => Object.keys(MATERIALS);
export const kindIds = () => Object.keys(KINDS3D);
export const kindLabel = (id, lang = "en") => KINDS3D[id]?.label?.[lang] ?? KINDS3D[id]?.label?.en ?? id;
export const kindDefaults = (id) => { const k = KINDS3D[id], [width, depth, height] = k.size; return { width, depth, height, z: k.z ?? 0, material: materialOfKind(id) }; };
