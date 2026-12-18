// Packs every cursor frame the page uses into ONE png (design/cursors/maplestory/sheet.png) plus sheet.json
// { w, h, at: { "<frame src>": [x, y] } }, so a page loads one image instead of ~30 one by one.
// The single frames and cursors.json stay (they are the source; a page falls back to them if the sheet is missing).
// Run: node shared/scripts/cursors/build-sheet.mjs   (no packages; reads 8-bit RGBA PNGs, writes 8-bit RGBA)
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync, deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "design", "cursors", "maplestory");
const FRAMES = join(ROOT, "frames");
const WANT = ["point", "clickable", "press", "pickup", "hold", "scroll_v", "scroll_h", "arrows_v", "arrows_h", "house", "busy"];   // same list as js/cursor.mjs
const SHEET_W = 256, PAD = 1;

/** Decodes a non-interlaced 8-bit RGBA PNG into { w, h, px }. */
export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("not a PNG");
  let w = 0, h = 0; const idat = [];
  for (let p = 8; p < buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString("latin1", p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 6 || d[12] !== 0) throw new Error("only 8-bit RGBA, not interlaced"); }
    if (type === "IDAT") idat.push(d);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? px[row + i - 4] : 0, b = y ? px[row - stride + i] : 0, c = i >= 4 && y ? px[row - stride + i - 4] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[row + i] = v & 255;
    }
  }
  return { w, h, px };
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, "latin1"); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
export function encodePng(w, h, px) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);   // filter 0 on every row
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const meta = JSON.parse(await readFile(join(FRAMES, "cursors.json"), "utf8"));
const srcs = [...new Set(WANT.flatMap((n) => (meta[n]?.frames || []).map((f) => f.src)))];
const imgs = await Promise.all(srcs.map(async (s) => ({ s, ...decodePng(await readFile(join(FRAMES, s))) })));
imgs.sort((a, b) => b.h - a.h);
// shelf packing: rows of frames, 1 px of empty space around each so scaling never bleeds a neighbour in
let x = 0, y = 0, rowH = 0; const at = {};
for (const im of imgs) {
  if (x + im.w + PAD > SHEET_W) { x = 0; y += rowH + PAD; rowH = 0; }
  at[im.s] = [x, y]; im.x = x; im.y = y; x += im.w + PAD; rowH = Math.max(rowH, im.h);
}
const H = y + rowH;
const sheet = Buffer.alloc(SHEET_W * H * 4);
for (const im of imgs) for (let r = 0; r < im.h; r++) im.px.copy(sheet, ((im.y + r) * SHEET_W + im.x) * 4, r * im.w * 4, (r + 1) * im.w * 4);
const png = encodePng(SHEET_W, H, sheet);
const v = createHash("sha1").update(png).digest("hex").slice(0, 10);
await writeFile(join(ROOT, "sheet.png"), png);
await writeFile(join(ROOT, "sheet.json"), JSON.stringify({ w: SHEET_W, h: H, v, at }) + "\n");
console.log(`sheet.png ${SHEET_W}x${H}, ${srcs.length} frames, ${png.length} bytes, v=${v}`);
