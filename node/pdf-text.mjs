// The text of a PDF with where it stands on the page. Small on purpose: Flate and ASCII filters, object streams,
// ToUnicode and Windows-1252 fonts, form XObjects, encryption only with an empty password. No images, no OCR.
// Untrusted input: everything is bounded.

import { inflateSync } from "node:zlib";
import { decrypter } from "./pdf-crypt.mjs";

const MAX_OBJECTS = 5000, MAX_STREAM = 8 * 1024 * 1024, MAX_TOTAL = 32 * 1024 * 1024, MAX_ITEMS = 20000, MAX_PAGES = 30, MAX_DEPTH = 4;
const fail = (code) => Object.assign(new Error(code), { status: 400, code });

function objectsOf(buf) {
  const text = buf.toString("latin1"), objects = new Map();
  const head = /(?:^|[\r\n\s])(\d{1,7})\s+(\d{1,3})\s+obj\b/g;
  for (let m; (m = head.exec(text));) {
    const from = head.lastIndex;
    let end = text.indexOf("endobj", from), dict = "", stream = null;
    const s = text.indexOf("stream", from);
    if (s >= 0 && (end < 0 || s < end)) {
      let a = s + 6;
      if (text[a] === "\r") a++;
      if (text[a] === "\n") a++;
      const b = text.indexOf("endstream", a);
      if (b < 0) break;
      dict = text.slice(from, s);
      stream = buf.subarray(a, b);
      end = text.indexOf("endobj", b);
    } else dict = text.slice(from, end < 0 ? text.length : end);
    objects.set(Number(m[1]), { dict, stream, num: Number(m[1]), gen: Number(m[2]), at: m.index });
    if (objects.size > MAX_OBJECTS) throw fail("pdfTooBig");
    head.lastIndex = end < 0 ? text.length : end + 6;
  }
  return objects;
}

/** The dictionary that starts at the first "<<" from `at`, with its nesting. */
function dictAt(text, at) {
  const start = text.indexOf("<<", at);
  if (start < 0) return "";
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === "<" && text[i + 1] === "<") { depth++; i++; }
    else if (text[i] === ">" && text[i + 1] === ">") { depth--; i++; if (!depth) return text.slice(start, i + 1); }
  }
  return text.slice(start);
}

/** One filter of a stream; null for one that holds no text (images) or is not known. */
function unfilter(name, data) {
  if (name === "FlateDecode" || name === "Fl") {
    try { return inflateSync(data, { maxOutputLength: MAX_STREAM, finishFlush: 2 }); } catch { throw fail("pdfDamaged"); }
  }
  if (name === "ASCIIHexDecode" || name === "AHx") {
    const hex = data.toString("latin1").split(">")[0].replace(/\s/g, "");
    return Buffer.from(hex.length % 2 ? hex + "0" : hex, "hex");
  }
  if (name === "ASCII85Decode" || name === "A85") {
    const text = data.toString("latin1").replace(/\s/g, "").replace(/^<~/, "").split("~")[0];
    const out = Buffer.alloc(Math.min(MAX_STREAM, text.length * 4));
    let n = 0, count = 0, at = 0;
    const put = (bytes) => { for (let k = 0; k < bytes; k++) out[at++] = Math.floor(n / 256 ** (3 - k)) % 256; n = 0; count = 0; };
    for (const ch of text) {
      if (at + 4 > out.length) break;
      if (ch === "z" && !count) { put(4); continue; }
      n = n * 85 + ch.charCodeAt(0) - 33;
      if (++count === 5) put(4);
    }
    if (count > 1) { const bytes = count - 1; while (count++ < 5) n = n * 85 + 84; put(bytes); }
    return out.subarray(0, at);
  }
  return null;
}

function reader(objects, decrypt) {
  let total = 0;
  const get = (n) => objects.get(Number(n));
  /** A value of a dictionary: the referenced object's text, an inline dictionary or array, or "". */
  const value = (dict, key) => {
    const m = new RegExp(`/${key}(?![A-Za-z0-9])\\s*`).exec(dict);
    if (!m) return "";
    const rest = dict.slice(m.index + m[0].length);
    const ref = /^(\d+)\s+\d+\s+R/.exec(rest);
    if (ref) return get(ref[1])?.dict ?? "";
    if (rest.startsWith("<<")) return dictAt(rest, 0);
    if (rest.startsWith("[")) {
      let depth = 0;
      for (let i = 0; i < rest.length; i++) { if (rest[i] === "[") depth++; else if (rest[i] === "]" && !--depth) return rest.slice(0, i + 1); }
    }
    return /^\/?[^\s/<>[\]()]*/.exec(rest)?.[0] ?? "";
  };
  const data = (obj) => {
    if (!obj?.stream) return Buffer.alloc(0);
    let out = obj.stream;
    if (decrypt) {
      // the line end before "endstream" is not part of the encrypted bytes
      const length = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(obj.dict)?.[1];
      let end = out.length;
      if (length && Number(length) <= end) end = Number(length);
      else { if (out[end - 1] === 10) end--; if (out[end - 1] === 13) end--; }
      out = decrypt(out.subarray(0, end), obj.num, obj.gen);
    }
    for (const [, name] of value(obj.dict, "Filter").matchAll(/\/?([A-Za-z0-9]+)/g)) {
      out = unfilter(name, out);
      if (!out) return Buffer.alloc(0);
    }
    total += out.length;
    if (total > MAX_TOTAL) throw fail("pdfTooBig");
    return out;
  };
  return { get, value, data };
}

/** Adds the objects that are packed in object streams; a later definition of a number wins. */
function unpack(objects, pdf) {
  for (const box of [...objects.values()].filter((o) => o.stream && /\/Type\s*\/ObjStm/.test(o.dict))) {
    const count = Number(/\/N\s+(\d+)/.exec(box.dict)?.[1] ?? 0), first = Number(/\/First\s+(\d+)/.exec(box.dict)?.[1] ?? 0);
    const body = pdf.data(box).toString("latin1"), head = body.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < count && 2 * i + 1 < head.length; i++) {
      const num = head[2 * i], next = i + 1 < count ? head[2 * i + 3] : undefined;
      if ((objects.get(num)?.at ?? -1) > box.at) continue;
      objects.set(num, { dict: body.slice(first + head[2 * i + 1], next === undefined ? body.length : first + next), stream: null, num, gen: 0, at: box.at });
      if (objects.size > MAX_OBJECTS) throw fail("pdfTooBig");
    }
  }
}

/** The bytes of the string that the text starts with. */
const firstString = (s) => /** @type {{ str?: Buffer } | undefined} */ (tokens(s).next().value)?.str ?? Buffer.alloc(0);

/** The bytes of the string that follows a key, written as (text) or <hex>. */
function stringOf(dict, key) {
  const m = new RegExp(`/${key}\\s*(?=[(<])`).exec(dict);
  if (!m) return Buffer.alloc(0);
  return firstString(dict.slice(m.index + m[0].length, m.index + m[0].length + 1024));
}

/** How to decrypt the streams of this file, or null when it is not encrypted. */
function security(buf, objects) {
  const text = buf.toString("latin1");
  const found = /\/Encrypt(?![A-Za-z])\s*(?:(\d+)\s+\d+\s+R)?/.exec(text);
  if (!found) return null;
  const dict = found[1] ? objects.get(Number(found[1]))?.dict ?? "" : dictAt(text, found.index);
  const number = (key, or) => Number(new RegExp(`/${key}\\s+(-?\\d+)`).exec(dict)?.[1] ?? or);
  // /Length of the handler itself, not the one inside a crypt filter
  const outer = dict.replace(/\/CF\s*<<[\s\S]*?>>\s*>>/, "");
  const id = /\/ID\s*\[\s*(<[0-9a-fA-F\s]*>|\((?:\\[\s\S]|[^\\)])*\))/.exec(text);
  const decrypt = decrypter({
    filter: /\/Filter\s*\/(\w+)/.exec(dict)?.[1],
    v: number("V", 0), r: number("R", 0), p: number("P", 0),
    bits: Number(/\/Length\s+(\d+)/.exec(outer)?.[1] ?? 40),
    O: stringOf(dict, "O"), U: stringOf(dict, "U"), UE: stringOf(dict, "UE"),
    id: id ? firstString(id[1]) : Buffer.alloc(0),
    metadata: !/\/EncryptMetadata\s+false/.test(dict),
    cfm: /\/CFM\s*\/(\w+)/.exec(dict)?.[1],
  });
  if (!decrypt) throw fail("pdfEncrypted");
  return decrypt;
}

const utf16 = (hex) => { let s = ""; for (let i = 0; i + 4 <= hex.length; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16)); return s; };

function cmap(text) {
  const map = new Map();
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(parseInt(m[1], 16), utf16(m[2]));
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]+>|\[[^\]]*\])/g)) {
      const from = parseInt(m[1], 16), to = Math.min(parseInt(m[2], 16), from + 4096);
      if (m[3].startsWith("[")) { const list = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)]; list.forEach((x, i) => map.set(from + i, utf16(x[1]))); }
      else { const base = m[3].slice(1, -1); for (let c = from; c <= to; c++) map.set(c, utf16(base.slice(0, -4)) + String.fromCharCode(parseInt(base.slice(-4), 16) + c - from)); }
    }
  return map;
}

const ansi = new TextDecoder("windows-1252");

// "Microsoft: Print to PDF" can leave the Unicode map of a font empty. The glyph numbers then follow the standard
// TrueType order, where 3 to 97 are the characters space to tilde.
const glyph = (c) => (c >= 3 && c <= 97 ? String.fromCharCode(c + 29) : "");

function fontOf(dict, pdf) {
  const two = /\/Subtype\s*\/Type0/.test(dict);
  const uni = /\/ToUnicode\s+(\d+)\s+\d+\s+R/.exec(dict);
  const map = uni ? cmap(pdf.data(pdf.get(uni[1])).toString("latin1")) : null;
  const widths = new Map();
  let missing = 500;
  if (two) {
    const list = pdf.value(dict, "DescendantFonts"), ref = /(\d+)\s+\d+\s+R/.exec(list);
    const child = ref ? pdf.get(ref[1])?.dict ?? "" : list;
    missing = Number(/\/DW\s+(\d+)/.exec(child)?.[1] ?? 1000);
    const w = pdf.value(child, "W").slice(1, -1);
    for (const m of w.matchAll(/(\d+)\s*(?:\[([^\]]*)\]|\s(\d+)\s+(\d+(?:\.\d+)?))/g)) {
      const from = Number(m[1]);
      if (m[2] !== undefined) m[2].trim().split(/\s+/).forEach((x, i) => widths.set(from + i, Number(x)));
      else for (let c = from; c <= Math.min(Number(m[3]), from + 4096); c++) widths.set(c, Number(m[4]));
    }
  } else {
    const first = Number(/\/FirstChar\s+(\d+)/.exec(dict)?.[1] ?? 0);
    pdf.value(dict, "Widths").replace(/[[\]]/g, " ").trim().split(/\s+/).filter(Boolean).forEach((x, i) => widths.set(first + i, Number(x)));
  }
  return {
    decode(bytes) {
      let text = "", width = 0, spaces = 0, count = 0;
      for (let i = 0; i < bytes.length; i += two ? 2 : 1) {
        const c = two ? (bytes[i] << 8) | (bytes[i + 1] ?? 0) : bytes[i];
        text += map?.size ? map.get(c) ?? (two ? "" : ansi.decode(Uint8Array.of(c))) : two ? glyph(c) : ansi.decode(Uint8Array.of(c));
        width += widths.get(c) ?? missing;
        if (!two && c === 32) spaces++;
        count++;
      }
      return { text, width: width / 1000, spaces, count };
    },
  };
}

/** Content stream to tokens: numbers, names, strings (as Buffers), arrays and operators. */
function* tokens(s) {
  const n = s.length;
  let i = 0;
  const literal = () => {
    const out = [];
    let depth = 1;
    for (i++; i < n; i++) {
      let c = s[i];
      if (c === "\\") {
        c = s[++i];
        const oct = /^[0-7]{1,3}/.exec(s.slice(i, i + 3))?.[0];
        if (oct) { out.push(parseInt(oct, 8) & 255); i += oct.length - 1; }
        else if (c !== "\r" && c !== "\n") out.push(({ n: 10, r: 13, t: 9, b: 8, f: 12 })[c] ?? c.charCodeAt(0));
      } else if (c === "(") { depth++; out.push(40); }
      else if (c === ")") { if (!--depth) break; out.push(41); }
      else out.push(c.charCodeAt(0));
    }
    i++;
    return Buffer.from(out);
  };
  while (i < n) {
    const c = s[i];
    if (/\s/.test(c)) i++;
    else if (c === "%") { while (i < n && s[i] !== "\n" && s[i] !== "\r") i++; }
    else if (c === "(") yield { str: literal() };
    else if (c === "<" && s[i + 1] !== "<") {
      const end = s.indexOf(">", i), hex = s.slice(i + 1, end < 0 ? n : end).replace(/\s/g, "");
      i = end < 0 ? n : end + 1;
      yield { str: Buffer.from(hex.length % 2 ? hex + "0" : hex, "hex") };
    } else if (c === "<" || c === ">") i += 2;
    else if (c === "[" || c === "]") { i++; yield { punct: c }; }
    else {
      const m = /[^\s()<>[\]{}%/]*/y;
      m.lastIndex = c === "/" ? i + 1 : i;
      const word = m.exec(s)[0];
      i = Math.max(m.lastIndex, i + 1);
      if (c === "/") yield { name: word };
      else if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) yield { num: Number(word) };
      else {
        yield { op: word };
        // inline image data is not text: skip to its end
        if (word === "ID") { const e = s.indexOf("EI", i); i = e < 0 ? n : e + 2; }
      }
    }
  }
}

const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const ID = [1, 0, 0, 1, 0, 0];

function run(content, resources, ctm, pdf, out, page, depth) {
  const fonts = new Map(), fontDict = pdf.value(resources, "Font"), xobjects = pdf.value(resources, "XObject");
  const font = (name) => {
    if (!fonts.has(name)) fonts.set(name, fontOf(pdf.value(fontDict, name), pdf));
    return fonts.get(name);
  };
  let g = { ctm, font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0 };
  const saved = [];
  let tm = ID, lm = ID, stack = [], array = null;
  const show = (bytes) => {
    if (!g.font) return;
    const d = g.font.decode(bytes);
    const advance = (d.width * g.size + d.count * g.tc + d.spaces * g.tw) * g.th;
    const m = mul(tm, g.ctm), sx = Math.hypot(m[0], m[1]);
    if (d.text.trim()) {
      out.push({ page, x: m[4], y: m[5], w: advance * sx, size: Math.abs(g.size) * sx, text: d.text });
      if (out.length > MAX_ITEMS) throw fail("pdfTooBig");
    }
    tm = mul([1, 0, 0, 1, advance, 0], tm);
  };
  const newLine = (tx, ty) => { lm = mul([1, 0, 0, 1, tx, ty], lm); tm = lm; };
  for (const t of tokens(content)) {
    if (t.punct === "[") { array = []; continue; }
    if (t.punct === "]") { stack.push({ list: array ?? [] }); array = null; continue; }
    if (!t.op) { (array ?? stack).push(t); if (stack.length > 100) stack = stack.slice(-20); continue; }
    const v = stack.map((x) => x.num ?? 0);
    const op = t.op;
    if (op === "q") saved.push({ ...g });
    else if (op === "Q") g = saved.pop() ?? g;
    else if (op === "cm" && v.length >= 6) g.ctm = mul(v.slice(-6), g.ctm);
    else if (op === "BT") { tm = ID; lm = ID; }
    else if (op === "Tf") { g.font = font(stack[0]?.name ?? ""); g.size = v[1] ?? 0; }
    else if (op === "Tc") g.tc = v[0];
    else if (op === "Tw") g.tw = v[0];
    else if (op === "Tz") g.th = v[0] / 100;
    else if (op === "TL") g.tl = v[0];
    else if (op === "Td") newLine(v[0], v[1]);
    else if (op === "TD") { g.tl = -v[1]; newLine(v[0], v[1]); }
    else if (op === "Tm" && v.length >= 6) { tm = v.slice(-6); lm = tm; }
    else if (op === "T*") newLine(0, -g.tl);
    else if (op === "Tj") { if (stack[0]?.str) show(stack[0].str); }
    else if (op === "'" || op === '"') { newLine(0, -g.tl); const s = stack.at(-1); if (s?.str) show(s.str); }
    else if (op === "TJ") for (const x of stack[0]?.list ?? []) { if (x.str) show(x.str); else tm = mul([1, 0, 0, 1, -(x.num ?? 0) / 1000 * g.size * g.th, 0], tm); }
    else if (op === "Do" && depth < MAX_DEPTH) {
      const ref = new RegExp(`/${String(stack[0]?.name).replace(/[^\w.+-]/g, "")}\\s+(\\d+)\\s+\\d+\\s+R`).exec(xobjects);
      const x = ref && pdf.get(ref[1]);
      if (x && /\/Subtype\s*\/Form/.test(x.dict)) {
        const matrix = pdf.value(x.dict, "Matrix").replace(/[[\]]/g, " ").trim().split(/\s+/).map(Number);
        run(pdf.data(x).toString("latin1"), pdf.value(x.dict, "Resources") || resources, matrix.length === 6 ? mul(matrix, g.ctm) : g.ctm, pdf, out, page, depth + 1);
      }
    }
    stack = [];
  }
}

/** Every piece of text in a PDF: { page, x, y, w, size, text }, y growing upwards. Throws an error with a code. */
export function pdfItems(buf) {
  if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") throw fail("notPdf");
  const objects = objectsOf(buf), pdf = reader(objects, security(buf, objects));
  unpack(objects, pdf);
  const pages = [...objects.values()].filter((o) => /\/Type\s*\/Page(?![A-Za-z])/.test(o.dict)).slice(0, MAX_PAGES);
  if (!pages.length) throw fail("pdfDamaged");
  const out = [];
  pages.forEach((p, i) => {
    // resources may be inherited from the page tree
    let dict = p.dict, resources = pdf.value(dict, "Resources");
    for (let up = 0; !resources && up < 8; up++) {
      const parent = /\/Parent\s+(\d+)\s+\d+\s+R/.exec(dict);
      if (!parent) break;
      dict = pdf.get(parent[1])?.dict ?? "";
      resources = pdf.value(dict, "Resources");
    }
    const c = /\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(p.dict)?.[1] ?? "";
    let refs = [...c.matchAll(/(\d+)\s+\d+\s+R/g)].map((m) => m[1]);
    // /Contents may point at an array object
    if (refs.length === 1 && !pdf.get(refs[0])?.stream) refs = [...(pdf.get(refs[0])?.dict ?? "").matchAll(/(\d+)\s+\d+\s+R/g)].map((m) => m[1]);
    run(refs.map((r) => pdf.data(pdf.get(r)).toString("latin1")).join("\n"), resources, ID, pdf, out, i, 0);
  });
  return out;
}

const digits = (ch) => /[\d.,-]/.test(ch ?? "");

/** The items as lines from top to bottom, each a list of cells (pieces that touch are joined) with their x. */
export function pdfLines(items) {
  const sorted = [...items].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const rows = [];
  for (const it of sorted) {
    const last = rows.at(-1);
    if (last && last.page === it.page && Math.abs(last.y - it.y) <= Math.max(1, it.size * 0.12)) last.items.push(it);
    else rows.push({ page: it.page, y: it.y, items: [it] });
  }
  return rows.map((r) => {
    const cells = [];
    for (const it of r.items.sort((a, b) => a.x - b.x)) {
      // two texts may be printed across each other: a piece joins the run that ends where it starts and is of its kind
      let c = null, best = Infinity;
      for (const x of cells) {
        const gap = it.x - x.end;
        if (gap < -it.size * 0.3 || gap >= it.size * 0.6) continue;
        const score = Math.abs(gap) + (digits(x.text.at(-1)) === digits(it.text[0]) ? 0 : it.size * 0.4);
        if (score < best) { best = score; c = x; }
      }
      if (c) { const gap = it.x - c.end; c.text += (gap > it.size * 0.15 && !c.text.endsWith(" ") ? " " : "") + it.text; c.end = it.x + it.w; }
      else cells.push({ x: it.x, end: it.x + it.w, text: it.text });
    }
    return { page: r.page, y: r.y, cells: cells.sort((a, b) => a.x - b.x).map((c) => ({ x: Math.round(c.x), end: Math.round(c.end), text: c.text.replace(/\s+/g, " ").trim() })).filter((c) => c.text) };
  }).filter((r) => r.cells.length);
}
