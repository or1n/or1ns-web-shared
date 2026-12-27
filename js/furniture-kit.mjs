// Small builder for the furniture shapes. Builders think in edges: x from the left side, y from the FRONT, z from the bottom (mm).
// The result is in the local frame of a piece: x and y centred, front at -depth/2, x, y, z the minimum corner of each part.

/** @typedef {{ x: number, y: number, z: number, w: number, d: number, h: number, shape: "box"|"cyl", material: string, color?: string }} Part */

export const FACE = 18;
export const GRIP = 14;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Collects parts and clips them to the bounding box of the piece; parts thinner than 1 mm are dropped. */
export function kit(W, D, H, main) {
  /** @type {Part[]} */
  const parts = [];
  const put = (shape, material, x0, x1, y0, y1, z0, z1) => {
    const [a, b] = [clamp(x0, 0, W), clamp(x1, 0, W)], [c, d] = [clamp(y0, 0, D), clamp(y1, 0, D)], [e, f] = [clamp(z0, 0, H), clamp(z1, 0, H)];
    if (b - a < 1 || d - c < 1 || f - e < 1) return;
    parts.push({ x: a - W / 2, y: c - D / 2, z: e, w: b - a, d: d - c, h: f - e, shape, material });
  };
  return {
    W, D, H, main, parts,
    box: (material, x0, x1, y0, y1, z0, z1) => put("box", material, x0, x1, y0, y1, z0, z1),
    cyl: (material, x0, x1, y0, y1, z0, z1) => put("cyl", material, x0, x1, y0, y1, z0, z1),
    /** An upright round rod of radius r centred on (cx, cy). */
    rod: (material, cx, cy, r, z0, z1) => put("cyl", material, cx - r, cx + r, cy - r, cy + r, z0, z1),
  };
}

/** Four square or round legs from z = 0 to top, inset from the corners of the given footprint. */
export function legs(k, material, size, top, { inset = 0, round = false, x0 = 0, x1 = k.W, y0 = 0, y1 = k.D } = {}) {
  const add = round ? k.cyl : k.box;
  for (const x of [x0 + inset, x1 - inset - size]) for (const y of [y0 + inset, y1 - inset - size]) add(material, x, x + size, y, y + size, 0, top);
}

/**
 * A front panel (door or drawer) with its handle, between y = GRIP and GRIP + FACE.
 * grip: "bar" (horizontal, near the top), "left" or "right" (upright bar near that side), "none".
 */
export function front(k, material, x0, x1, z0, z1, grip = "bar", handle = "black") {
  const g = 3, a = x0 + g, b = x1 - g, c = z0 + g, e = z1 - g;
  k.box(material, a, b, GRIP, GRIP + FACE, c, e);
  if (grip === "none") return;
  if (grip === "bar") {
    const len = Math.min(180, (b - a) * 0.5), mid = (a + b) / 2, top = e - Math.min(45, (e - c) * 0.25);
    k.box(handle, mid - len / 2, mid + len / 2, 0, GRIP, top - 14, top);
    return;
  }
  const x = grip === "left" ? a + 30 : b - 44;
  const len = Math.min(180, (e - c) * 0.4), mid = c + (e - c) * (z0 > 1200 ? 0.2 : z1 - z0 > 1400 ? 0.5 : 0.78);
  k.box(handle, x, x + 14, 0, GRIP, mid - len / 2, mid + len / 2);
}

/** Number of doors for a width, about `each` mm wide. */
export const doorCount = (W, each = 600, max = 6) => clamp(Math.round(W / each), 1, max);

/** n doors side by side between z0 and z1, handles meeting in pairs. */
export function doors(k, material, z0, z1, n) {
  for (let i = 0; i < n; i++) front(k, material, (k.W / n) * i, (k.W / n) * (i + 1), z0, z1, n > 1 && i % 2 === 1 ? "left" : "right");
}

/** An open shelf unit: four uprights and n boards spread from `low` to the top. */
export function shelves(k, frame, board, n, { post = 25, low = 60, thick = 22 } = {}) {
  legs(k, frame, post, k.H);
  for (let i = 0; i < n; i++) {
    const z = low + ((k.H - thick - low) / Math.max(1, n - 1)) * i;
    k.box(board, post, k.W - post, 0, k.D, z, z + thick);
  }
}
