import { test } from "node:test";
import assert from "node:assert/strict";
import { shapePicture } from "./pixel-shape.mjs";

const plate = [88, 94, 109], face = [240, 240, 240];
const picture = (w, h, inside) => { const a = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.set([...(inside(x, y) ? face : plate), 255], (y * w + x) * 4); return a; };
const alpha = (a, w, x, y) => a[(y * w + x) * 4 + 3];

test("the square plate goes, the key keeps its stepped corners and gets an outline", () => {
  const w = 12, h = 12, inside = (x, y) => x >= 2 && x < 10 && y >= 2 && y < 10 && !((x === 2 || x === 9) && (y === 2 || y === 9));
  const out = shapePicture(picture(w, h, inside), w, h, { plates: [plate] });
  assert.equal(alpha(out, w, 0, 0), 0);
  assert.equal(alpha(out, w, 1, 1), 0);
  assert.deepEqual([...out.slice((2 * w + 2) * 4, (2 * w + 2) * 4 + 4)], [38, 42, 52, 255]);
  assert.equal(out[(5 * w + 5) * 4], 240);
});
test("a picture that would mostly vanish stays as it is", () => {
  const src = picture(8, 8, () => false);
  assert.equal(shapePicture(src, 8, 8, { plates: [plate] }), src);
});
