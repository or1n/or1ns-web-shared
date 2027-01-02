// Image helpers for any app (browser only).
//
//   const url = await trimImage(file, { pad: 4, max: 512 });   // crop empty (transparent or flat-colour) edges
//   const url = await fileToDataUrl(file);
//
// trimImage looks at the picture's edges: fully transparent pixels count as empty, and on a picture with no
// transparency, pixels close to the corner colour do (a plain background). It keeps `pad` pixels around what is left,
// scales down to at most `max` pixels on the long side (pixel art is scaled without smoothing) and returns a PNG
// data URL. A picture that is all empty comes back unchanged.

/** The size a picture gets so that its long side is at most `max`; never larger than it was. */
export function fitSize(width, height, max) {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** A photo made small enough to upload: at most `max` pixels on the long side, as base64 of a JPEG (or the type asked). */
export async function shrinkImage(file, { max = 1600, type = "image/jpeg", quality = 0.85 } = {}) {
  const bmp = await createImageBitmap(file), c = document.createElement("canvas");
  Object.assign(c, fitSize(bmp.width, bmp.height, max));
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL(type, quality).split(",")[1];
}

export function fileToDataUrl(file) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => bad(r.error); r.readAsDataURL(file); });
}

function loadImage(src) {
  return new Promise((ok, bad) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => bad(new Error("Not a picture this browser can read")); img.src = src; });
}

export async function trimImage(fileOrUrl, { pad = 4, max = 512, tolerance = 18, square = false } = {}) {
  const src = typeof fileOrUrl === "string" ? fileOrUrl : await fileToDataUrl(fileOrUrl);
  const img = await loadImage(src);
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, w, h).data;

  let transparent = false;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { transparent = true; break; }
  const bg = [d[0], d[1], d[2]];
  const empty = transparent
    ? (i) => d[i + 3] < 12
    : (i) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) <= tolerance * 3;

  let top = h, left = w, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (empty((y * w + x) * 4)) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return src; // nothing but background

  let x0 = Math.max(0, left - pad), y0 = Math.max(0, top - pad);
  let cw = Math.min(w, right + pad + 1) - x0, ch = Math.min(h, bottom + pad + 1) - y0;
  if (square) { const s = Math.max(cw, ch); x0 -= (s - cw) / 2; y0 -= (s - ch) / 2; cw = ch = s; }
  const k = Math.min(1, max / Math.max(cw, ch));
  // small pixel art may be scaled up by whole steps so it stays crisp
  const up = k === 1 && Math.max(cw, ch) * 2 <= max ? Math.floor(max / Math.max(cw, ch)) : 1;
  const out = document.createElement("canvas");
  out.width = Math.round(cw * k * up); out.height = Math.round(ch * k * up);
  const o = out.getContext("2d");
  o.imageSmoothingEnabled = k < 1;
  o.drawImage(c, x0, y0, cw, ch, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
