// A small ASCII DXF reader (R12 / AC1009 and later), for floor plans and other 2D drawings. Pure: no DOM, no Node built-ins.
// The file is untrusted input: size, entity count and coordinate range are capped, unknown entities are skipped, nothing is evaluated.
//   const text = decodeDxf(bytes);                  // Windows-1252 unless the header says UTF-8
//   const { entities } = parseDxf(text);            // LINE, ARC, CIRCLE, SOLID, TEXT, MTEXT, LWPOLYLINE, POLYLINE
// Entity shapes: { type, layer, p: [[x, y], ...], r?, a0?, a1?, text?, height?, closed? } (SOLID points are in drawing order round the shape).

export const DXF_LIMITS = { bytes: 2 * 1024 * 1024, entities: 20000, points: 100000, coordinate: 1e7, text: 200 };

export class DxfError extends Error {}

/** @param {Uint8Array} bytes @returns {string} */
export function decodeDxf(bytes, limits = DXF_LIMITS) {
  if (bytes.length > limits.bytes) throw new DxfError("The drawing is too big");
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096));
  if (head.startsWith("AutoCAD Binary DXF")) throw new DxfError("Binary DXF is not supported: save it as ASCII DXF");
  const version = /\$ACADVER\s+1\s+AC(\d{4})/.exec(head);
  return new TextDecoder(version && Number(version[1]) >= 1021 ? "utf-8" : "windows-1252").decode(bytes);
}

const unicode = (s) => s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_m, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%[dD]/g, "°").replace(/%%[cC]/g, "Ø").replace(/%%[pP]/g, "±");

/** @param {string} text @returns {{ entities: any[] }} */
export function parseDxf(text, limits = DXF_LIMITS) {
  if (typeof text !== "string" || !text) throw new DxfError("The drawing is empty");
  if (text.length > limits.bytes) throw new DxfError("The drawing is too big");
  const lines = text.split(/\r\n|\n|\r/);
  /** @type {[number, string][]} */
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i].trim() || NaN);
    if (!Number.isInteger(code)) throw new DxfError(`This is not an ASCII DXF file (line ${i + 1})`);
    pairs.push([code, lines[i + 1]]);
  }
  const entities = [];
  let points = 0, inEntities = false, found = false, poly = null;
  const number = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || Math.abs(n) > limits.coordinate) throw new DxfError("The drawing has a number out of range");
    return n;
  };
  const push = (e) => {
    points += e.p.length;
    if (entities.length >= limits.entities || points > limits.points) throw new DxfError("The drawing has too many parts");
    entities.push(e);
  };
  for (let i = 0; i < pairs.length; ) {
    const [code, raw] = pairs[i++];
    if (code !== 0) continue;
    const type = raw.trim().toUpperCase();
    const fields = [];
    while (i < pairs.length && pairs[i][0] !== 0) fields.push(pairs[i++]);
    const get = (c) => fields.find((f) => f[0] === c)?.[1];
    if (type === "SECTION") { inEntities = get(2)?.trim() === "ENTITIES"; found ||= inEntities; continue; }
    if (type === "ENDSEC") { inEntities = false; continue; }
    if (!inEntities) continue;
    const layer = (get(8) ?? "0").trim().slice(0, 64);
    const at = (x, y) => [number(get(x) ?? 0), number(get(y) ?? 0)];
    if (type === "LINE") push({ type, layer, p: [at(10, 20), at(11, 21)] });
    else if (type === "CIRCLE") push({ type, layer, p: [at(10, 20)], r: Math.abs(number(get(40) ?? 0)) });
    else if (type === "ARC") push({ type, layer, p: [at(10, 20)], r: Math.abs(number(get(40) ?? 0)), a0: number(get(50) ?? 0), a1: number(get(51) ?? 360) });
    else if (type === "SOLID" || type === "TRACE") {
      // DXF stores the corners as 1, 2, 4, 3: swap the last two to go round the shape. A triangle repeats corner 3.
      const a = at(10, 20), b = at(11, 21), c = at(12, 22), d = get(13) === undefined ? c : at(13, 23);
      const p = [a, b, d, c].filter((q, n, all) => n === 0 || q[0] !== all[n - 1][0] || q[1] !== all[n - 1][1]);
      if (p.length >= 3) push({ type: "SOLID", layer, p, closed: true });
    } else if (type === "TEXT" || type === "MTEXT") {
      push({ type: "TEXT", layer, p: [at(10, 20)], height: Math.abs(number(get(40) ?? 0)), text: unicode(String(get(1) ?? "")).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limits.text) });
    } else if (type === "LWPOLYLINE") {
      const p = [];
      let x = null;
      for (const [c, v] of fields) {
        if (c === 10) x = number(v);
        else if (c === 20 && x !== null) { p.push([x, number(v)]); x = null; }
      }
      if (p.length >= 2) push({ type: "POLYLINE", layer, p, closed: (Number(get(70)) & 1) === 1 });
    } else if (type === "POLYLINE") poly = { type: "POLYLINE", layer, p: [], closed: (Number(get(70)) & 1) === 1 };
    else if (type === "VERTEX" && poly) { poly.p.push(at(10, 20)); if (poly.p.length > limits.points) throw new DxfError("The drawing has too many parts"); }
    else if (type === "SEQEND" && poly) { if (poly.p.length >= 2) push(poly); poly = null; }
  }
  if (!found) throw new DxfError("This is not a DXF drawing (no ENTITIES section)");
  return { entities };
}
