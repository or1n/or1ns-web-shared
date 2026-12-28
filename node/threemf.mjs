// Reads the meshes of a 3MF print file (a zip with XML), with Node built-ins only. The file is untrusted input: sizes are capped,
// nothing is written or run, and only <object> names, vertices and triangles are taken. Objects placed by <components> are not followed.
//   readZip(buffer) -> Map name -> Buffer;  read3mf(buffer) -> [{ name, color, v: [x,y,z, ...], t: [a,b,c, ...] }]
import { inflateRawSync } from "node:zlib";

const LIMIT = { entries: 200, bytes: 64 * 1024 * 1024 };

/** @param {Buffer} buf */
export function readZip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(end + 10), out = new Map();
  if (count > LIMIT.entries) throw new Error("too many files in the zip");
  let o = buf.readUInt32LE(end + 16), total = 0;
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(o) !== 0x02014b50) throw new Error("broken zip directory");
    const method = buf.readUInt16LE(o + 10), size = buf.readUInt32LE(o + 20), full = buf.readUInt32LE(o + 24);
    const nameLength = buf.readUInt16LE(o + 28), skip = nameLength + buf.readUInt16LE(o + 30) + buf.readUInt16LE(o + 32), local = buf.readUInt32LE(o + 42);
    const name = buf.toString("utf8", o + 46, o + 46 + nameLength);
    if ((total += full) > LIMIT.bytes) throw new Error("the zip unpacks too large");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), raw = buf.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new Error("unknown zip compression");
    out.set(name, method === 8 ? inflateRawSync(raw, { maxOutputLength: LIMIT.bytes }) : raw);
    o += 46 + skip;
  }
  return out;
}

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const unescape = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[e]);

/** @param {Buffer} buf */
export function read3mf(buf) {
  const xml = readZip(buf).get("3D/3dmodel.model")?.toString("utf8");
  if (!xml) throw new Error("no 3D model in this file");
  const colors = [...xml.matchAll(/<base\s[^>]*>/g)].map((m) => attr(m[0], "displaycolor")?.slice(0, 7));
  return [...xml.matchAll(/<object\s([^>]*)>([\s\S]*?)<\/object>/g)].flatMap(([, head, body]) => {
    const v = [], t = [], tag = ` ${head}`;
    for (const m of body.matchAll(/<vertex\s[^>]*>/g)) v.push(Number(attr(m[0], "x")), Number(attr(m[0], "y")), Number(attr(m[0], "z")));
    for (const m of body.matchAll(/<triangle\s[^>]*>/g)) t.push(Number(attr(m[0], "v1")), Number(attr(m[0], "v2")), Number(attr(m[0], "v3")));
    if (!t.length || v.some((n) => !Number.isFinite(n)) || t.some((i) => !Number.isInteger(i) || i < 0 || i >= v.length / 3)) return [];
    return [{ name: unescape(attr(tag, "name") ?? "part"), color: colors[Number(attr(tag, "pindex") ?? 0)] ?? "#888888", v, t }];
  });
}
