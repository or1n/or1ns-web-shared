// The standard security handler of PDF, for files that open with an empty password (most "protected" letters only
// forbid editing). A file that needs a password is refused. Untrusted input: lengths are checked.

import { createCipheriv, createDecipheriv, createHash } from "node:crypto";

const PAD = Buffer.from("28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a", "hex");
const digest = (name, ...parts) => createHash(name).update(Buffer.concat(parts)).digest();
const md5 = (...parts) => digest("md5", ...parts);

/** RC4 by hand: OpenSSL 3 no longer offers it by default. */
function rc4(key, data) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i), out = Buffer.alloc(data.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]];
    out[k] = data[k] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}

function aesDecrypt(key, data) {
  if (data.length < 32 || data.length % 16) return Buffer.alloc(0);
  const d = createDecipheriv(`aes-${key.length * 8}-cbc`, key, data.subarray(0, 16));
  d.setAutoPadding(false);
  const out = Buffer.concat([d.update(data.subarray(16)), d.final()]);
  const pad = out[out.length - 1];
  return pad >= 1 && pad <= 16 ? out.subarray(0, out.length - pad) : out;
}

/** The password hash of revision 6 (revision 5 is its first step only). */
function hash(r, salt) {
  let k = digest("sha256", salt);
  if (r === 5) return k;
  let e, round = 0;
  do {
    const c = createCipheriv("aes-128-cbc", k.subarray(0, 16), k.subarray(16, 32));
    c.setAutoPadding(false);
    e = c.update(Buffer.concat(Array(64).fill(k)));
    k = digest(["sha256", "sha384", "sha512"][e.subarray(0, 16).reduce((a, b) => a + b, 0) % 3], e);
    round++;
  } while (round < 64 || e[e.length - 1] > round - 32);
  return k.subarray(0, 32);
}

/**
 * From the encryption dictionary's values to a function (bytes, object number, generation) that gives the plain bytes,
 * or null when the empty password does not open the file or the handler is not known.
 */
export function decrypter({ filter, v, r, bits, p, O, U, UE, id, metadata, cfm }) {
  if (filter !== "Standard") return null;
  if (v === 5 && (r === 5 || r === 6)) {
    if (U.length < 48 || UE.length < 32 || !hash(r, U.subarray(32, 40)).equals(U.subarray(0, 32))) return null;
    const d = createDecipheriv("aes-256-cbc", hash(r, U.subarray(40, 48)), Buffer.alloc(16));
    d.setAutoPadding(false);
    const key = Buffer.concat([d.update(UE.subarray(0, 32)), d.final()]);
    return (data) => aesDecrypt(key, data);
  }
  if (![1, 2, 4].includes(v) || r < 2 || r > 4 || O.length < 32 || U.length < 32) return null;
  const n = r === 2 ? 5 : Math.min(16, Math.max(5, bits >> 3)), flags = Buffer.alloc(4);
  flags.writeInt32LE(p | 0);
  let key = md5(PAD, O.subarray(0, 32), flags, id, ...(r === 4 && !metadata ? [Buffer.alloc(4, 255)] : []));
  if (r >= 3) for (let i = 0; i < 50; i++) key = md5(key.subarray(0, n));
  key = key.subarray(0, n);
  if (r === 2) { if (!rc4(key, PAD).equals(U.subarray(0, 32))) return null; }
  else {
    let check = rc4(key, md5(PAD, id));
    for (let i = 1; i < 20; i++) check = rc4(key.map((b) => b ^ i), check);
    if (!check.equals(U.subarray(0, 16))) return null;
  }
  const aes = v === 4 && cfm === "AESV2";
  return (data, num, gen) => {
    const salt = Buffer.from([num & 255, (num >> 8) & 255, (num >> 16) & 255, gen & 255, (gen >> 8) & 255]);
    const own = md5(key, salt, ...(aes ? [Buffer.from("sAlT")] : [])).subarray(0, Math.min(n + 5, 16));
    return aes ? aesDecrypt(own, data) : rc4(own, data);
  };
}
