// Shapes of living, office, hall and bedroom furniture. Each builder gets a kit (see furniture-kit.mjs).
import { FACE, GRIP, clamp, front, doors, doorCount, legs, shelves } from "./furniture-kit.mjs";

const BACK = GRIP + FACE;

function desk(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 0, D, H - 30, H);
  for (const x of [W * 0.1, W * 0.9 - 70]) {
    box("black", x, x + 70, D * 0.05, D * 0.95, 0, 30);
    box("black", x, x + 70, D * 0.5, D * 0.5 + 50, 30, H - 30);
  }
  box("black", W * 0.1 + 70, W * 0.9 - 70, D * 0.5, D * 0.5 + 30, H - 110, H - 60);
}

// Screen on a round neck and a flat foot; the dark panel is in front of the casing.
function monitor(k) {
  const { W, D, H, main, box, rod } = k;
  const low = H * 0.25, y = D * 0.35;
  box(main, W * 0.3, W * 0.7, 0, D, 0, 14);
  rod(main, W / 2, y + 60, 18, 14, low + 40);
  box(main, 0, W, y, y + 25, low, H);
  box("screen", 12, W - 12, y - 4, y, low + 20, H - 12);
  box(main, W / 2 - 40, W / 2 + 40, y + 25, y + 78, low + 40, low + 120);
}

function pcTower(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 10, D, 15, H);
  legs(k, "black", 30, 15, { inset: 15, y0: 10 });
  for (let i = 0; i < 7; i++) box("grey", W * 0.15, W * 0.85, 5, 10, H * 0.15 + i * H * 0.09, H * 0.15 + i * H * 0.09 + H * 0.04);
  box("black", W * 0.4, W * 0.6, 0, 10, H * 0.86, H * 0.91);
}

function seat(k, material, z) {
  k.box(material, k.W * 0.04, k.W * 0.96, 0, k.D * 0.85, z - 60, z);
  k.box(material, k.W * 0.08, k.W * 0.92, k.D * 0.85, k.D, z, k.H);
}

function chair(k) {
  const z = k.H * 0.52;
  legs(k, "black", 35, z - 60, { inset: 20 });
  seat(k, k.main, z);
}

// Swivel chair: five-point base reduced to a cross, gas column, seat, backrest and two arms.
function officeChair(k) {
  const { W, D, H, main, box, cyl, rod } = k;
  const z = H * 0.48;
  box("black", 0, W, D / 2 - 25, D / 2 + 25, 45, 75);
  box("black", W / 2 - 25, W / 2 + 25, 0, D / 2 - 25, 45, 75);
  box("black", W / 2 - 25, W / 2 + 25, D / 2 + 25, D, 45, 75);
  for (const [x, y] of [[20, D / 2], [W - 20, D / 2], [W / 2, 20], [W / 2, D - 20]]) cyl("black", x - 20, x + 20, y - 20, y + 20, 0, 45);
  rod("steel", W / 2, D / 2, 30, 75, z - 70);
  box(main, W * 0.13, W * 0.87, D * 0.12, D * 0.8, z - 70, z);
  box(main, W * 0.18, W * 0.82, D * 0.8, D * 0.92, z + 40, H);
  box("black", W / 2 - 25, W / 2 + 25, D * 0.8, D * 0.92, z - 70, z + 40);
  for (const x of [W * 0.06, W * 0.87]) {
    box("black", x, x + W * 0.07, D * 0.45, D * 0.55, z - 40, z + 170);
    box(main, x, x + W * 0.07, D * 0.25, D * 0.75, z + 170, z + 200);
  }
}

// Low sideboard on short legs: a top and a row of doors.
function lowCabinet(k) {
  const { W, D, H, main, box } = k;
  const foot = Math.min(100, H * 0.18);
  legs(k, "black", 35, foot, { inset: 30, round: true, y0: BACK });
  box(main, 0, W, BACK, D, foot, H - 22);
  box(main, 0, W, 0, D, H - 22, H);
  doors(k, main, foot, H - 22, doorCount(W, 400));
}

function turntable(k) {
  const { W, D, H, main, box, cyl, rod } = k;
  const top = H * 0.6, r = Math.min(W * 0.36, D * 0.45);
  legs(k, "black", 30, 14, { inset: 15, round: true });
  box(main, 0, W, 0, D, 14, top);
  cyl("black", W * 0.06, W * 0.06 + 2 * r, D / 2 - r, D / 2 + r, top, top + 12);
  rod("red", W * 0.06 + r, D / 2, r * 0.3, top + 12, top + 14);
  rod("steel", W * 0.9, D * 0.75, 18, top, H);
  box("steel", W * 0.88, W * 0.92, D * 0.25, D * 0.75 - 18, H - 12, H - 4);
}

function speaker(k) {
  const { W, D, H, main, box, cyl } = k;
  box(main, 0, W, 20, D, 0, H);
  const r = W * 0.35;
  cyl("black", W / 2 - r, W / 2 + r, 0, 20, H * 0.18, H * 0.18 + 2 * r);
  cyl("steel", W / 2 - r * 0.45, W / 2 + r * 0.45, 8, 20, H * 0.72, H * 0.72 + r * 0.9);
}

// Thin screen; with a free height below it gets a foot.
function tv(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, D * 0.4, D * 0.4 + 30, 40, H);
  box("screen", 12, W - 12, D * 0.4 - 4, D * 0.4, 52, H - 12);
  for (const x of [W * 0.15, W * 0.85 - 40]) box("black", x, x + 40, 0, D, 0, 15);
  for (const x of [W * 0.15, W * 0.85 - 40]) box("black", x, x + 40, D * 0.4, D * 0.4 + 30, 15, 40);
}

function wallShelf(k) {
  const { W, D, H, main, box } = k;
  const n = clamp(Math.round(H / 350) + 1, 1, 6), t = Math.min(22, H / n);
  for (const x of [W * 0.08, W * 0.92 - 18]) box("black", x, x + 18, D - 15, D, 0, H);
  for (let i = 0; i < n; i++) {
    const z = n === 1 ? H - t : ((H - t) / (n - 1)) * i;
    box(main, 0, W, 0, D - 15, z, z + t);
  }
}

// Legs, base, two arm rests, back, seat cushions and back cushions.
function sofa(k) {
  const { W, D, H, main, box } = k;
  const foot = Math.min(90, H * 0.12), arm = Math.min(180, W * 0.12), base = H * 0.33, sit = H * 0.52;
  legs(k, "black", 50, foot, { inset: 30, round: true });
  box(main, arm, W - arm, 0, D, foot, base);
  for (const x of [0, W - arm]) box(main, x, x + arm, 0, D, foot, H * 0.7);
  box(main, arm, W - arm, D * 0.78, D, base, H * 0.82);
  const n = clamp(Math.round((W - 2 * arm) / 650), 1, 4), each = (W - 2 * arm) / n;
  for (let i = 0; i < n; i++) {
    const a = arm + i * each + 6, b = arm + (i + 1) * each - 6;
    box(main, a, b, 0, D * 0.58, base, sit);
    box(main, a, b, D * 0.6, D * 0.78, base + 20, H);
  }
}

function sideTable(k) {
  const { W, D, H, main, box } = k;
  legs(k, "black", 30, H - 25);
  box(main, 0, W, 0, D, H - 25, H);
  box(main, 30, W - 30, 30, D - 30, H * 0.25, H * 0.25 + 18);
}

function roundTable(k) {
  const { W, D, H, main, cyl } = k;
  legs(k, "black", 45, H - 35, { inset: Math.min(W, D) * 0.18, round: true });
  cyl(main, 0, W, 0, D, H - 35, H);
}

function bookcase(k) {
  shelves(k, "black", k.main, clamp(Math.round(k.H / 360) + 1, 2, 8), { post: 28, low: 90 });
}

function shoeRack(k) {
  const { W, D, H, main, box } = k;
  legs(k, main, 22, H);
  const n = clamp(Math.round(H / 220), 2, 6);
  for (let i = 0; i < n; i++) {
    const z = 60 + ((H - 90) / (n - 1)) * i;
    for (let j = 0; j < 4; j++) box(main, 22, W - 22, D * 0.05 + j * D * 0.27, D * 0.05 + j * D * 0.27 + 14, z, z + 12);
  }
}

// Wall rack: top shelf, a hanging bar with hooks and a few coats below it.
function coatRack(k) {
  const { W, D, H, main, box } = k;
  box(main, 0, W, 0, D, H - 30, H);
  for (const x of [0, W - 25]) box("black", x, x + 25, D - 25, D, H * 0.55, H - 30);
  box("black", 25, W - 25, D - 25, D, H * 0.82, H * 0.82 + 40);
  box("steel", 0, W, D * 0.45, D * 0.45 + 20, H - 80, H - 60);
  const n = clamp(Math.round(W / 250), 2, 8);
  for (let i = 0; i < n; i++) {
    const x = (W / n) * (i + 0.5);
    box("black", x - 8, x + 8, D - 75, D - 25, H * 0.82, H * 0.82 + 20);
    box(i % 2 ? "grey" : "fabric-dark", x - W / n / 3, x + W / n / 3, D * 0.15, D - 80, i % 3 ? H * 0.12 : 0, H - 90);
  }
}

// Tall cupboard on a plinth; upper and lower doors when it is very tall.
function wardrobe(k, mirrors = false) {
  const { W, D, H, main, box } = k;
  const plinth = Math.min(70, H * 0.1), n = doorCount(W, 500, 8);
  box("black", 0, W, 60, D, 0, plinth);
  box(main, 0, W, BACK, D, plinth, H);
  for (let i = 0; i < n; i++) {
    const a = (W / n) * i, b = (W / n) * (i + 1), mirror = mirrors && i === Math.floor((n - 1) / 2);
    front(k, mirror ? "mirror" : main, a, b, plinth, H, i % 2 ? "left" : "right");
  }
}
const mirrorWardrobe = (k) => wardrobe(k, true);

function bed(k) {
  const { W, D, H, main, box } = k;
  const foot = Math.min(150, H * 0.2), head = 90, base = H * 0.34, top = H * 0.55;
  legs(k, "black", 60, foot, { inset: 40, round: true, y1: D - head });
  box(main, 0, W, 0, D - head, foot, base);
  box("white", 20, W - 20, 20, D - head, base, top);
  box(main, 0, W, D - head, D, 0, H);
  for (const [a, b] of [[0.08, 0.46], [0.54, 0.92]]) box("cream", W * a, W * b, D - head - 420, D - head - 40, top, top + 100);
  box("sage", 10, W - 10, 10, D * 0.5, top, top + 60);
}

function nightstand(k) {
  const { W, D, H, main, box } = k;
  const foot = H * 0.3;
  legs(k, "oak", 30, foot, { inset: 25, round: true, y0: BACK });
  box(main, 0, W, BACK, D, foot, H - 25);
  box("oak", 0, W, 0, D, H - 25, H);
  front(k, main, 0, W, H * 0.55, H - 25);
  front(k, main, 0, W, foot, H * 0.55, "none");
}

// Folding crate: floor, corner posts, slatted sides and a rim.
function crate(k) {
  const { W, D, H, main, box } = k;
  const t = 15;
  box(main, t, W - t, 0, D, 0, t);
  legs(k, main, t, H);
  for (let i = 1; i <= 3; i++) {
    const z = (H / 3) * i - 30;
    for (const y of [0, D - t]) box(main, t, W - t, y, y + t, z, z + 30);
    for (const x of [0, W - t]) box(main, x, x + t, t, D - t, z, z + 30);
  }
}

export const LIVING = {
  desk, monitor, "pc-tower": pcTower, chair, "office-chair": officeChair, "low-cabinet": lowCabinet, turntable, speaker, tv,
  "wall-shelf": wallShelf, sofa, "side-table": sideTable, "round-table": roundTable, bookcase, "shoe-rack": shoeRack,
  "coat-rack": coatRack, wardrobe, "mirror-wardrobe": mirrorWardrobe, bed, nightstand, crate,
};
