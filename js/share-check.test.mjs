import test from "node:test";
import assert from "node:assert/strict";
import { SHARE_HINTS, isBlack, judgeShare, shareHint, windowNumber } from "./share-check.mjs";

const game = { found: true, title: "MapleStory", hwnd: 4242, w: 1366, h: 768 };
const shot = { surface: "window", label: "window:4242:0", width: 1368, height: 800, black: false };

test("hints name the window MWatch reported", () => {
  assert.equal(shareHint(game), 'Choose "Window", then "MapleStory".');
  assert.equal(shareHint(null), 'Choose "Window".');
  assert.equal(SHARE_HINTS.monitorTypeSurfaces, "exclude");
});

test("window number and black picture", () => {
  assert.equal(windowNumber("window:4242:0"), 4242);
  assert.equal(windowNumber("MapleStory"), null);
  assert.equal(isBlack(new Uint8Array([0, 0, 0, 255, 3, 3, 3, 255])), true);
  assert.equal(isBlack(new Uint8Array([0, 0, 0, 255, 90, 0, 0, 255])), false);
  assert.equal(isBlack(new Uint8Array(0)), false);
});

test("the picked track is judged", () => {
  const level = (s, g = game) => judgeShare({ ...shot, ...s }, g).level;
  assert.equal(level({}), "ok");
  assert.equal(level({ label: "window:7:0" }), "warn");
  assert.equal(level({ black: true }), "warn");
  assert.equal(level({ surface: "monitor" }), "warn");
  assert.equal(level({ surface: "browser" }, null), "warn");
  assert.equal(level({}, null), "unsure");
  assert.equal(level({}, { found: false }), "unsure");
  assert.equal(level({ label: "MapleStory" }), "ok");
  assert.equal(level({ label: "Notepad" }), "warn");
  assert.equal(level({ label: "" }), "unsure");
  assert.equal(level({ label: "", width: 3840, height: 2100 }), "warn");
  assert.match(judgeShare({ ...shot, label: "window:7:0" }, game).text, /pick "MapleStory"/);
});
