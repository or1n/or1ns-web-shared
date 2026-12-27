// Shapes of kitchen parts and appliances. Each builder gets a kit (see furniture-kit.mjs).
import { FACE, GRIP, clamp, front, doors, doorCount, shelves } from "./furniture-kit.mjs";

const BACK = GRIP + FACE;

function baseCabinet(k) {
  const { W, D, H, main, box } = k;
  const plinth = Math.min(100, H * 0.15), drawer = H - plinth - Math.min(150, H * 0.2), n = doorCount(W);
  box("black", 0, W, 60, D, 0, plinth);
  box(main, 0, W, BACK, D, plinth, H);
  for (let i = 0; i < n; i++) front(k, main, (W / n) * i, (W / n) * (i + 1), drawer, H);
  doors(k, main, plinth, drawer, n);
}

function wallCabinet(k) {
  k.box(k.main, 0, k.W, BACK, k.D, 0, k.H);
  doors(k, k.main, 0, k.H, doorCount(k.W));
}

function counter(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 8, D, 0, H);
  box("steel", 0, W, 0, 8, H * 0.2, H * 0.8);
}

/** A hollow bowl: bottom, four walls and a drain. */
function bowl(k, material, x0, x1, y0, y1, z0, z1, t = 14) {
  k.box(material, x0, x1, y0, y1, z0, z0 + t);
  k.box(material, x0, x1, y0, y0 + t, z0 + t, z1);
  k.box(material, x0, x1, y1 - t, y1, z0 + t, z1);
  k.box(material, x0, x0 + t, y0 + t, y1 - t, z0 + t, z1);
  k.box(material, x1 - t, x1, y0 + t, y1 - t, z0 + t, z1);
}

function sink(k) {
  const { W, D, H, main } = k;
  bowl(k, main, 0, W, 0, D, 0, H);
  k.rod("black", W / 2, D / 2, 30, 14, 20);
}

function tap(k) {
  const { W, D, H, main, box, cyl, rod } = k;
  const r = clamp(W * 0.08, 8, 18), y = D - 30;
  cyl(main, W / 2 - 30, W / 2 + 30, D - 60, D, 0, 20);
  rod(main, W / 2, y, r, 20, H * 0.85);
  box(main, W / 2 - r, W / 2 + r, 0, y + r, H * 0.85, H * 0.85 + 2 * r);
  rod(main, W / 2, r, r, H * 0.62, H * 0.85);
  box("black", W / 2 - 40, W / 2 + 40, y - 8, y + 8, H * 0.85 + 2 * r, H);
}

function pipes(k) {
  const { W, D, H, main, box, rod } = k;
  const r = clamp(W * 0.07, 6, 14);
  for (const x of [r, W / 2, W - r]) {
    rod(main, x, D - r - 6, r, 0, H);
    for (const z of [H * 0.2, H * 0.75]) box("steel", x - r - 4, x + r + 4, D - 6, D, z, z + 18);
  }
  rod("steel", W / 2, D - 3 * r - 16, r * 1.6, H * 0.45, H * 0.45 + 40);
}

// An upright round water heater: connection pipes, a narrower control box with two dials and a lamp, the body and its plate.
function boiler(k) {
  const { W, D, H, main, box, cyl, rod } = k;
  const pipe = H * 0.09, ctl = H * 0.21, f = 40, cy = (D + f) / 2;
  rod("copper", W * 0.4, cy, 11, 0, pipe);
  rod("steel", W * 0.6, cy, 11, 0, pipe);
  cyl(main, W * 0.2, W * 0.8, f, D - f, pipe, ctl);
  box("white", W * 0.26, W * 0.74, 14, f, pipe + 10, ctl - 10);
  const z = (pipe + ctl) / 2;
  for (const x of [W * 0.35, W * 0.65]) {
    cyl("grey", x - 32, x + 32, 2, 14, z - 26, z + 26);
    box("black", x - 4, x + 4, 0, 2, z - 20, z + 20);
  }
  box("red", W / 2 - 9, W / 2 + 9, 0, 14, z - 34, z - 16);
  cyl(main, 0, W, f, D, ctl, H - 40);
  cyl("grey", W * 0.05, W * 0.95, f + 20, D - 20, H - 40, H);
  box("steel", W * 0.36, W * 0.64, 22, f, H * 0.32, H * 0.39);
  box("blue", W * 0.39, W * 0.61, 19, 22, H * 0.365, H * 0.382);
}

function wallTiles(k) {
  const { W, D, H, main, box } = k;
  const nx = clamp(Math.round(W / 200), 1, 8), nz = clamp(Math.round(H / 200), 1, 5), g = 4;
  box(main, 0, W, 2, D, 0, H);
  for (let j = 1; j < nz; j++) box("grout", 0, W, 0, 2, (H / nz) * j - g / 2, (H / nz) * j + g / 2);
  for (let j = 0; j < nz; j++) for (let i = 1; i < nx; i++) box("grout", (W / nx) * i - g / 2, (W / nx) * i + g / 2, 0, 2, (H / nz) * j + g / 2, (H / nz) * (j + 1) - g / 2);
}

function rail(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 0, 14, H - 16, H);
  for (const x of [10, W - 30]) box(main, x, x + 20, 14, D, H - 24, H);
  const n = clamp(Math.round(W / 110), 2, 10);
  for (let i = 0; i < n; i++) {
    const x = (W / n) * (i + 0.5);
    box("black", x - 3, x + 3, 3, 9, H * 0.45, H - 16);
    box("black", x - 3, x + 3, 0, 14, H * 0.45 - 8, H * 0.45);
  }
}

function wallBin(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 12, D - 15, 0, H * 0.82);
  box("grey", 0, W, 8, D - 15, H * 0.82, H);
  box("black", W * 0.3, W * 0.7, 0, 8, H * 0.86, H * 0.94);
  box("steel", W * 0.15, W * 0.85, D - 15, D, H * 0.5, H * 0.75);
}

function hob(k) {
  const { W, D, H, main, box, cyl } = k;
  box(main, 0, W, 0, D, 0, H - 3);
  const r = Math.min(W, D) * 0.18;
  for (const x of [W * 0.28, W * 0.72]) for (const y of [D * 0.34, D * 0.76]) cyl("grey", x - r, x + r, y - r * 0.85, y + r * 0.85, H - 3, H);
  for (let i = 0; i < 4; i++) box("steel", W * 0.36 + i * W * 0.08, W * 0.36 + i * W * 0.08 + 18, D * 0.05, D * 0.05 + 18, H - 3, H);
}

function shelfBoard(k) {
  const { W, D, H, main, box } = k;
  const t = Math.min(25, H);
  box(main, 0, W, 0, D, H - t, H);
  for (const x of [W * 0.1, W * 0.9 - 20]) {
    box("steel", x, x + 20, D - 12, D, 0, H - t);
    box("steel", x, x + 20, D * 0.35, D - 12, H - t - 10, H - t);
  }
}

function dishwasher(k) {
  const { W, D, H, main, box } = k;
  box("black", 20, W - 20, 70, D, 0, 80);
  box(main, 0, W, BACK, D, 80, H - 30);
  box(main, 0, W, 0, D, H - 30, H);
  box(main, 4, W - 4, GRIP, BACK, 84, H - 160);
  box("steel", 4, W - 4, GRIP, BACK, H - 154, H - 30);
  box("black", W * 0.38, W * 0.62, 0, GRIP, H - 115, H - 70);
  box("black", W * 0.72, W * 0.8, 8, GRIP, H - 90, H - 70);
  for (let i = 0; i < 4; i++) box("grey", W * 0.82 + i * W * 0.04, W * 0.82 + i * W * 0.04 + 14, 8, GRIP, H - 100, H - 86);
}

function hood(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 0, D, 0, H * 0.4);
  box(main, W * 0.01, W * 0.99, D * 0.2, D, H * 0.4, H * 0.7);
  box(main, W * 0.02, W * 0.98, D * 0.45, D, H * 0.7, H);
  for (let i = 0; i < 8; i++) box("black", W * 0.3 + i * W * 0.05, W * 0.3 + i * W * 0.05 + W * 0.025, D * 0.25, D * 0.4, H * 0.7, H * 0.72);
}

// A ribbed flexible duct going up, with a collar at both ends.
function duct(k) {
  const { W, D, H, main, cyl } = k;
  cyl("steel", 0, W, 0, D, 0, 40);
  const n = clamp(Math.round((H - 80) / 60), 1, 25), step = (H - 80) / n;
  for (let i = 0; i < n; i++) {
    const z = 40 + i * step;
    cyl(main, W * 0.08, W * 0.92, D * 0.08, D * 0.92, z, z + step * 0.65);
    cyl("grey", W * 0.14, W * 0.86, D * 0.14, D * 0.86, z + step * 0.65, z + step);
  }
  cyl("steel", 0, W, 0, D, H - 40, H);
}

// Fridge above, freezer below; a small display panel on the upper door and one upright handle on each.
function fridge(k) {
  const { W, D, H, main, box } = k;
  const split = H * 0.42, f = 40;
  box("black", 20, W - 20, f + 20, D, 0, 30);
  box(main, 0, W, f + 30, D, 30, H);
  box(main, 0, W, f, f + 30, 30, split - 5);
  box("grey", 0, W, f, f + 30, split - 5, split + 5);
  box(main, 0, W, f, f + 30, split + 5, H);
  box("black", W * 0.38, W * 0.62, f - 5, f, H * 0.66, H * 0.79);
  box("black", W - 60, W - 35, 0, f, split + 60, split + 400);
  box("black", W - 60, W - 35, 0, f, split - 360, split - 60);
}

function openRack(k) {
  shelves(k, k.main, k.main, clamp(Math.round(k.H / 380), 2, 7), { post: 22, low: 120, thick: 18 });
}

export const KITCHEN = {
  "base-cabinet": baseCabinet, "wall-cabinet": wallCabinet, counter, sink, tap, pipes, boiler, "wall-tiles": wallTiles, rail,
  "wall-bin": wallBin, hob, "shelf-board": shelfBoard, dishwasher, hood, duct, fridge, "open-rack": openRack,
};
export { bowl };
