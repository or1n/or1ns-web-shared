// Shapes of laundry, bathroom and heating fixtures. Each builder gets a kit (see furniture-kit.mjs).
import { FACE, GRIP, clamp, doors, doorCount, legs } from "./furniture-kit.mjs";
import { bowl } from "./furniture-kitchen.mjs";

/** The round door of a machine, drawn as three stacked bands: a rim and the window inside it. */
function porthole(k, glass, cz, r, y) {
  const cx = k.W / 2, band = [[-r, -r / 2, 0.75], [-r / 2, r / 2, 1], [r / 2, r, 0.75]];
  for (const [a, b, s] of band) {
    k.box("grey", cx - r * s, cx + r * s, y - 20, y, cz + a, cz + b);
    k.box(glass, cx - r * s * 0.68, cx + r * s * 0.68, y - 32, y - 20, cz + a * 0.68, cz + b * 0.68);
  }
}

function machine(k, glass) {
  const { W, D, H, main, box, cyl } = k;
  const f = 40, panel = H - Math.min(130, H * 0.18);
  box(main, 0, W, f, D, 0, H);
  box("grey", W * 0.04, W * 0.32, f - 15, f, panel + 15, H - 15);
  cyl("steel", W * 0.46, W * 0.58, f - 30, f, panel + 25, H - 25);
  box("black", W * 0.65, W * 0.92, f - 8, f, panel + 35, H - 30);
  porthole(k, glass, panel * 0.52, Math.min(W * 0.36, panel * 0.4), f);
}
const washer = (k) => machine(k, "glass");
function dryer(k) {
  machine(k, k.main === "white" ? "cream" : "white");
  k.box("grey", k.W * 0.66, k.W * 0.94, 30, 40, k.H * 0.02, k.H * 0.085);
}

// A wall basin with its own tap and siphon below.
function basin(k) {
  const { W, D, H, main, box, rod } = k;
  const rim = H * 0.55, top = H - 110;
  bowl(k, main, 0, W, 0, D * 0.75, top - Math.min(150, rim * 0.4), top, 20);
  box(main, 0, W, D * 0.75, D, top - 60, top);
  rod("chrome", W / 2, D * 0.86, 14, top, H);
  box("chrome", W / 2 - 12, W / 2 + 12, D * 0.5, D * 0.86 - 14, H - 40, H - 16);
  rod("chrome", W / 2, D * 0.45, 20, 0, top - Math.min(150, rim * 0.4));
}

function vanity(k) {
  const { W, D, H, main, box } = k;
  const foot = Math.min(120, H * 0.25);
  legs(k, "black", 35, foot, { inset: 30, round: true, y0: GRIP + FACE });
  box(main, 0, W, GRIP + FACE, D, foot, H);
  doors(k, main, foot, H, Math.max(2, doorCount(W, 400)));
}

// Floor standing: foot, bowl, seat with lid, and the cistern against the wall with a button.
function toilet(k) {
  const { W, D, H, main, box, cyl } = k;
  const seat = H * 0.5, back = D * 0.72;
  cyl(main, W * 0.22, W * 0.78, D * 0.2, back, 0, seat * 0.55);
  cyl(main, W * 0.05, W * 0.95, 0, back, seat * 0.55, seat - 30);
  cyl("grey", W * 0.06, W * 0.94, 0, back, seat - 30, seat - 15);
  cyl(main, W * 0.06, W * 0.94, 0, back, seat - 15, seat + 10);
  box(main, W * 0.3, W * 0.7, back, D, 0, seat);
  box(main, 0, W, back, D, seat, H - 25);
  box("grey", 0, W, back - 5, D, H - 25, H - 8);
  box("chrome", W * 0.42, W * 0.58, back + 20, D - 20, H - 8, H);
}

// Panel radiator: a back panel, upright fins, a top grille, the valve and two pipes.
function radiator(k) {
  const { W, D, H, main, box, rod } = k;
  const low = Math.min(100, H * 0.15), end = W - 70, n = clamp(Math.round(end / 70), 3, 40), step = end / n;
  box(main, 0, end, D * 0.45, D * 0.8, low, H - 20);
  for (let i = 0; i < n; i++) box(main, i * step + step * 0.2, i * step + step * 0.8, 0, D * 0.45, low + 15, H - 35);
  box("grey", 0, end, 0, D * 0.8, H - 20, H);
  box(main, 0, 12, 0, D * 0.45, low, H - 20);
  rod("chrome", W - 35, D * 0.6, 12, 0, low + 60);
  box("chrome", end, W - 47, D * 0.6 - 10, D * 0.6 + 10, low + 30, low + 50);
  rod("white", W - 35, D * 0.6, 28, low + 60, low + 140);
}

// Shower set on the wall: thermostat bar, riser, head, hand shower hose and a soap tray.
function shower(k) {
  const { W, D, H, main, box, cyl, rod } = k;
  const mix = H * 0.5, wall = D - 30;
  box(main, W * 0.15, W * 0.85, wall - 30, wall, mix, mix + 60);
  for (const x of [W * 0.08, W * 0.85]) box("black", x, x + W * 0.07, wall - 40, wall, mix - 5, mix + 65);
  box(main, W * 0.3, W * 0.35, wall, D, mix, mix + 60);
  box(main, W * 0.65, W * 0.7, wall, D, mix, mix + 60);
  rod(main, W / 2, wall - 15, 11, mix + 60, H - 30);
  box(main, W / 2 - 11, W / 2 + 11, 120, wall - 26, H - 52, H - 30);
  cyl(main, W / 2 - 100, W / 2 + 100, 0, 200, H - 80, H - 52);
  rod("steel", W * 0.3, wall - 45, 9, H * 0.08, mix);
  box("black", W * 0.62, W * 0.9, wall - 80, wall, H * 0.68, H * 0.69);
  box("black", W / 2 + 14, W / 2 + 50, wall - 50, wall, H * 0.76, H * 0.83);
}

// A small stop block for a door: a flat plate, a finger with a lip and a catch.
function doorStop(k) {
  const { W, D, H, main, box, rod } = k;
  box("black", 0, W, D * 0.8, D, 0, H);
  box(main, W * 0.15, W * 0.85, D * 0.2, D * 0.8, H * 0.35, H * 0.65);
  box(main, W * 0.15, W * 0.85, 0, D * 0.2, H * 0.2, H * 0.8);
  rod("steel", W / 2, D * 0.55, Math.min(W, D) * 0.08, H * 0.65, H * 0.8);
}

export const BATH = { washer, dryer, basin, vanity, toilet, radiator, shower, "door-stop": doorStop };