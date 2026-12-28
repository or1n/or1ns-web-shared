// Reads the simple part of a partdown design: parts made of outlines extruded from a horizontal plane (xy), and an assembly that
// places them. Anything else (cuts, strokes, chamfers, side planes) is reported in `skipped`, never guessed. No eval: a small
// expression reader for numbers with units, + - * /, brackets and parameter names. Pure.
//   readPart(text, overrides) -> { name, material, color, made, solids: [{ prism } | { cyl }], skipped: [] }
//   readAssembly(text) -> { uses: [{ id, file, args }] }

/** The value of an expression like "x + 44 mm / 2". */
export function evalExpr(text, scope = {}) {
  const tokens = String(text).match(/\d+(?:\.\d+)?|[A-Za-z_]\w*|[-+*/()]/g) ?? [];
  let i = 0;
  const factor = () => {
    const t = tokens[i++];
    if (t === "-") return -factor();
    if (t === "(") { const v = sum(); i++; return v; }
    let v;
    if (/^\d/.test(t ?? "")) v = Number(t);
    else if (t && Object.hasOwn(scope, t)) v = scope[t];
    else throw new Error(`unknown value "${t}" in "${text}"`);
    if (tokens[i] === "mm" || tokens[i] === "deg") i++;
    return v;
  };
  const product = () => { let v = factor(); while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * factor() : v / factor(); return v; };
  const sum = () => { let v = product(); while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product(); return v; };
  return sum();
}

/** Splits at commas that are not inside brackets. */
function commas(text) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    if ("([".includes(text[i])) depth++;
    else if (")]".includes(text[i])) depth--;
    else if (text[i] === "," && !depth) { out.push(text.slice(from, i)); from = i + 1; }
  }
  out.push(text.slice(from));
  return out.map((s) => s.trim()).filter(Boolean);
}
const named = (parts) => Object.fromEntries(parts.map((p) => p.match(/^(\w+)\s*:\s*([\s\S]+)$/)).filter(Boolean).map((m) => [m[1], m[2]]));

/** One shape of a sketch: { points } or { circle: [x, y, r] }, or null when it is something else. */
function shape(kind, body, scope) {
  const args = commas(body), at = named(args), pair = (s) => commas(s.trim().slice(1, -1)).map((v) => evalExpr(v, scope));
  const [cx, cy] = at.center ? pair(at.center) : [0, 0];
  if (kind === "rect") {
    const w = evalExpr(args[0], scope), h = evalExpr(args[1], scope);
    return { points: [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]] };
  }
  if (kind === "polygon") return { points: commas(args[0].slice(1, -1)).map(pair) };
  if (kind === "circle") return { circle: [cx, cy, at.r ? evalExpr(at.r, scope) : evalExpr(at.d, scope) / 2] };
  return null;
}

/** The text between the bracket at `open` and its partner. */
function inside(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")" && !--depth) return text.slice(open + 1, i);
  }
  return "";
}

/** @param {string} text @param {Record<string, number>} [overrides] parameter values from the assembly */
export function readPart(text, overrides = {}) {
  const clean = text.replace(/\/\/.*$/gm, "");
  const name = clean.match(/^part\s+"([^"]*)"/m)?.[1] ?? "part";
  const scope = {}, skipped = [], solids = [], sketches = {};
  for (const [, word, key, expr] of clean.matchAll(/^\s*(param|let)\s+(\w+)\s*=\s*([^\n]+?)(?:\s+in\s+[^\n]*)?$/gm)) scope[key] = word === "param" && Object.hasOwn(overrides, key) ? overrides[key] : evalExpr(expr, scope);
  for (const m of clean.matchAll(/^\s*sketch\s+(\w+)\s+on\s+(\w+)\s*(\([^{}]*?\))?\s*\{([\s\S]*?)\}/gm)) {
    const [, id, plane, offset, body] = m, shapes = [];
    for (const s of body.matchAll(/\b(rect|polygon|circle|stroke|slot)\(/g)) {
      const made = shape(s[1], inside(body, s.index + s[1].length), scope);
      if (made) shapes.push(made); else skipped.push(`${s[1]} in ${id}`);
    }
    sketches[id] = { plane, z: offset ? evalExpr(offset.slice(1, -1), scope) : 0, shapes };
  }
  for (const m of clean.matchAll(/^\s*\w+\s*=\s*(extrude|cut|chamfer)\(/gm)) {
    const [kind, args] = [m[1], commas(inside(clean, m.index + m[0].length - 1))];
    const sketch = sketches[args[0]];
    if (kind !== "extrude" || !sketch || sketch.plane !== "xy") { skipped.push(`${kind} ${args[0]}`); continue; }
    if (args.length > 2) skipped.push(`options of extrude ${args[0]}`);
    const height = evalExpr(args[1], scope), z0 = sketch.z, z1 = z0 + height;
    for (const s of sketch.shapes) solids.push(s.circle ? { cyl: { axis: "z", c: [s.circle[0], s.circle[1]], r: s.circle[2], from: z0, to: z1 } } : { prism: { points: s.points, z0, z1 } });
  }
  return {
    name, solids, skipped,
    material: clean.match(/^\s*material\s+"([^"]*)"/m)?.[1] ?? "",
    color: clean.match(/^\s*color\s+"(#[0-9a-fA-F]{6})"/m)?.[1] ?? "#999999",
    made: clean.match(/^\s*made by (\w+)/m)?.[1] ?? "bought",
  };
}

/** The `use id = part("file.part", key: value)` lines of an assembly. */
export function readAssembly(text) {
  const uses = [...text.replace(/\/\/.*$/gm, "").matchAll(/^\s*use\s+(\w+)\s*=\s*part\("([^"]+)"([^\n]*)\)\s*$/gm)].map(([, id, file, rest]) => {
    const args = {};
    for (const [key, value] of Object.entries(named(commas(rest.replace(/^\s*,/, ""))))) { try { args[key] = evalExpr(value); } catch { /* refers to an assembly parameter: the part's own default applies */ } }
    return { id, file, args };
  });
  return { uses };
}
