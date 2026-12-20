import { test } from "node:test";
import assert from "node:assert/strict";
import { qrMatrix, qrPath, QR_MAX_BYTES } from "./qr.mjs";

// Reads the code back the way a scanner does: format bits, unmask, zigzag, de-interleave, check Reed-Solomon, decode byte mode.
function decode({ size, rows }) {
  const get = (x, y) => (rows[y][x] ? 1 : 0);
  let f = 0; for (let i = 0; i <= 5; i++) f |= get(8, i) << i; f |= get(8, 7) << 6; f |= get(8, 8) << 7; f |= get(7, 8) << 8; for (let i = 9; i < 15; i++) f |= get(14 - i, 8) << i;
  const data = (f ^ 0x5412) >>> 10; assert.equal(data >>> 3, 0, "level M"); const mask = data & 7;
  const version = (size - 17) / 4;
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < size && y < size) fn[y][x] = true; };
  mark(0, 0, 9, 9); mark(size - 8, 0, 8, 9); mark(0, size - 8, 9, 8); mark(6, 0, 1, size); mark(0, 6, size, 1);
  if (version >= 2) { const n = Math.floor(version / 7) + 2, step = Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2; const pos = [6]; for (let p = size - 7, i = n - 1; i >= 1; i--, p -= step) pos.splice(1, 0, p);
    pos.forEach((a, i) => pos.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return; mark(a - 2, b - 2, 5, 5); })); }
  if (version >= 7) { mark(size - 11, 0, 3, 6); mark(0, size - 11, 6, 3); }
  const M = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0][mask];
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v; if (!fn[y][x]) bits.push(get(x, y) ^ (M(x, y) ? 1 : 0)); } }
  const cw = []; for (let i = 0; i + 8 <= bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], nb = NB[version], ecc = EC[version];
  const raw = cw.length, shortBlocks = nb - (raw % nb), shortLen = Math.floor(raw / nb);
  const blocks = Array.from({ length: nb }, () => []);
  let k = 0; for (let i = 0; i < shortLen + 1; i++) for (let j = 0; j < nb; j++) { if (i === shortLen - ecc && j < shortBlocks) continue; if (k < cw.length) blocks[j].push(cw[k++]); }
  // syndromes: a valid block (data + ecc) evaluates to 0 at alpha^0..alpha^(ecc-1)
  const exp = [], log = []; { let x = 1; for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } }
  const mul = (a, b) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
  const out = [];
  for (const b of blocks) { for (let s = 0; s < ecc; s++) { let acc = 0; for (const c of b) acc = mul(acc, exp[s]) ^ c; assert.equal(acc, 0, "Reed-Solomon syndrome"); } out.push(...b.slice(0, b.length - ecc)); }
  assert.equal(out[0] >>> 4, 4, "byte mode");
  const lenBits = version < 10 ? 8 : 16; const all = out.map((b) => b.toString(2).padStart(8, "0")).join("");
  const n = parseInt(all.slice(4, 4 + lenBits), 2); const bytes = []; for (let i = 0; i < n; i++) bytes.push(parseInt(all.slice(4 + lenBits + i * 8, 12 + lenBits + i * 8), 2));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

test("a code reads back to the same text (all sizes, even blocks and uneven ones)", () => {
  for (const len of [1, 10, 14, 30, 42, 60, 100, 140, 180, QR_MAX_BYTES]) {
    const text = Array.from({ length: len }, (_, i) => String.fromCharCode(97 + ((i * 7) % 26))).join("");
    assert.equal(decode(qrMatrix(text)), text, `length ${len}`);
  }
  assert.equal(decode(qrMatrix("http://127.0.0.1:8780/home-inventory/?box=ä€")), "http://127.0.0.1:8780/home-inventory/?box=ä€");
});
test("version grows with the text; too long text throws", () => {
  assert.equal(qrMatrix("hi").version, 1);
  assert.ok(qrMatrix("x".repeat(100)).version > 4);
  assert.throws(() => qrMatrix("x".repeat(QR_MAX_BYTES + 1)), RangeError);
});
test("finder patterns are in place and the path has one square per dark module", () => {
  const m = qrMatrix("hello");
  for (const [x, y] of [[0, 0], [m.size - 7, 0], [0, m.size - 7]]) { assert.ok(m.rows[y][x] && m.rows[y + 3][x + 3] && !m.rows[y + 1][x + 1]); }
  const dark = m.rows.flat().filter(Boolean).length;
  assert.equal((qrPath(m).match(/M/g) || []).length, dark);
});
