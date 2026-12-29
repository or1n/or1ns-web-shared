// The PDF reader against made-up files of the kinds that other tools read: object streams, filter chains and
// files that open without a password.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { pdfItems } from "./pdf-text.mjs";

const bin = (s) => Buffer.from(s, "latin1");
const words = (buf) => pdfItems(buf).map((i) => i.text).join(" ");
const CONTENT = bin("BT /F1 10 Tf 50 700 Td (Made-up letter) Tj ET");
const FONT = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
const PAGE = "<< /Type /Page /Contents 2 0 R /Resources << /Font << /F1 3 0 R >> >> >>";

const obj = (n, dict, stream) => Buffer.concat([bin(`${n} 0 obj\n${dict}`), ...(stream ? [bin("\nstream\n"), stream, bin("\nendstream")] : []), bin("\nendobj\n")]);
const file = (objects, trailer = "") => Buffer.concat([bin("%PDF-1.7\n"), ...objects, bin(`trailer\n<< /Root 9 0 R ${trailer}>>\n`)]);
const streamObj = (n, filter, data, extra = "") => obj(n, `<< ${filter} /Length ${data.length} ${extra}>>`, data);
const simple = (filter, data) => file([obj(1, PAGE), streamObj(2, filter, data), obj(3, FONT)]);

test("page and font inside an object stream", () => {
  const bodies = [PAGE, FONT];
  const head = `1 0 3 ${bodies[0].length + 1} `;
  const packed = deflateSync(bin(head + bodies.join("\n")));
  const pdf = file([streamObj(4, "/Type /ObjStm /Filter /FlateDecode", packed, `/N 2 /First ${head.length} `), streamObj(2, "/Filter /FlateDecode", deflateSync(CONTENT))]);
  assert.equal(words(pdf), "Made-up letter");
});

function ascii85(buf) {
  let out = "";
  for (let i = 0; i < buf.length; i += 4) {
    const part = buf.subarray(i, i + 4), group = Buffer.alloc(4);
    part.copy(group);
    let n = group.readUInt32BE(0), five = "";
    for (let k = 0; k < 5; k++) { five = String.fromCharCode(33 + (n % 85)) + five; n = Math.floor(n / 85); }
    out += five.slice(0, part.length + 1);
  }
  return bin(out + "~>");
}

test("filter chains: ASCII85 and ASCIIHex around Flate", () => {
  assert.equal(words(simple("/Filter [/ASCII85Decode /FlateDecode]", ascii85(deflateSync(CONTENT)))), "Made-up letter");
  assert.equal(words(simple("/Filter [/AHx /Fl]", bin(deflateSync(CONTENT).toString("hex") + ">"))), "Made-up letter");
});

// --- encryption with an empty user password (the standard security handler) ---

const PAD = Buffer.from("28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a", "hex");
const md5 = (...parts) => createHash("md5").update(Buffer.concat(parts)).digest();
function rc4(key, data) {
  const s = Array.from({ length: 256 }, (_, i) => i), out = Buffer.alloc(data.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]];
    out[k] = data[k] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}
const aes = (bits, key, iv, data, pad = true) => {
  const c = createCipheriv(`aes-${bits}-cbc`, key, iv);
  c.setAutoPadding(pad);
  return Buffer.concat([c.update(data), c.final()]);
};
const hex = (b) => `<${b.toString("hex")}>`;
const IV = Buffer.alloc(16, 7), ID0 = Buffer.alloc(16, 1), P = -4;

/** An encrypted made-up file: R2 and R3 are RC4, R4 is AES-128; the user password is "userPassword". */
function legacy(r, userPassword = "") {
  const n = r === 2 ? 5 : 16, O = Buffer.alloc(32, 9), p = Buffer.alloc(4);
  p.writeInt32LE(P);
  const padded = Buffer.concat([bin(userPassword), PAD]).subarray(0, 32);
  let key = md5(padded, O, p, ID0);
  if (r >= 3) for (let i = 0; i < 50; i++) key = md5(key.subarray(0, n));
  key = key.subarray(0, n);
  let U = rc4(key, PAD);
  if (r >= 3) {
    U = rc4(key, md5(PAD, ID0));
    for (let i = 1; i < 20; i++) U = rc4(Buffer.from(key.map((b) => b ^ i)), U);
    U = Buffer.concat([U, Buffer.alloc(16)]);
  }
  const num = Buffer.from([2, 0, 0, 0, 0]);
  const objectKey = md5(key, num, ...(r === 4 ? [bin("sAlT")] : [])).subarray(0, Math.min(n + 5, 16));
  const body = r === 4 ? Buffer.concat([IV, aes(128, objectKey, IV, deflateSync(CONTENT))]) : rc4(objectKey, deflateSync(CONTENT));
  const more = r === 4 ? "/CF << /StdCF << /CFM /AESV2 >> >> /StmF /StdCF /StrF /StdCF " : "";
  const dict = `<< /Filter /Standard /V ${{ 2: 1, 3: 2, 4: 4 }[r]} /R ${r} /Length ${n * 8} ${more}/O ${hex(O)} /U ${hex(U)} /P ${P} >>`;
  return file([obj(1, PAGE), streamObj(2, "/Filter /FlateDecode", body), obj(3, FONT), obj(8, dict)], `/Encrypt 8 0 R /ID [${hex(ID0)} ${hex(ID0)}] `);
}

function hash6(password, salt) {
  let k = createHash("sha256").update(Buffer.concat([password, salt])).digest(), e, round = 0;
  do {
    const k1 = Buffer.concat(Array(64).fill(Buffer.concat([password, k])));
    e = aes(128, k.subarray(0, 16), k.subarray(16, 32), k1, false);
    k = createHash(["sha256", "sha384", "sha512"][e.subarray(0, 16).reduce((a, b) => a + b, 0) % 3]).update(e).digest();
    round++;
  } while (round < 64 || e[e.length - 1] > round - 32);
  return k.subarray(0, 32);
}

function aes256(userPassword = "") {
  const fileKey = Buffer.alloc(32, 5), pw = bin(userPassword), vs = bin("validate"), ks = bin("saltsalt");
  const U = Buffer.concat([hash6(pw, vs), vs, ks]);
  const UE = aes(256, hash6(pw, ks), Buffer.alloc(16), fileKey, false);
  const body = Buffer.concat([IV, aes(256, fileKey, IV, deflateSync(CONTENT))]);
  const dict = `<< /Filter /Standard /V 5 /R 6 /Length 256 /CF << /StdCF << /CFM /AESV3 >> >> /StmF /StdCF /O ${hex(Buffer.alloc(48))} /U ${hex(U)} /UE ${hex(UE)} /P ${P} >>`;
  return file([obj(1, PAGE), streamObj(2, "/Filter /FlateDecode", body), obj(3, FONT), obj(8, dict)], "/Encrypt 8 0 R ");
}

test("encrypted files that open without a password are read", () => {
  for (const [name, pdf] of [["R2", legacy(2)], ["R3", legacy(3)], ["R4", legacy(4)], ["R6", aes256()]]) assert.equal(words(pdf), "Made-up letter", name);
});

test("a file that needs a password is still refused", () => {
  for (const pdf of [legacy(3, "made-up"), aes256("made-up")]) assert.throws(() => pdfItems(pdf), { code: "pdfEncrypted" });
});
