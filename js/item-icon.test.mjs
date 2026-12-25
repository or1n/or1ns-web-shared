import test from "node:test";
import assert from "node:assert/strict";
import { iconSrc, iconOf } from "./item-icon.mjs";

test("iconSrc: game pictures go through the hub's /api/icon", () => {
  assert.match(iconSrc("https://meowdb.com/msclassic/classes/icons/1000.png"), /\/api\/icon\?src=https%3A%2F%2Fmeowdb\.com/);
  assert.match(iconSrc("https://maplestory.io/api/GMS/83/item/1302000/icon"), /\/api\/icon\?src=/);
});
test("iconSrc: the hub's own addresses stay as they are", () => {
  assert.match(iconSrc("/api/icons/12.png"), /\/api\/icons\/12\.png$/);
  assert.match(iconSrc("/api/icon?src=x"), /\/api\/icon\?src=x$/);
});
test("iconSrc: other sites, data urls and scripts give no picture", () => {
  for (const bad of ["", null, undefined, "data:image/png;base64,AA", "javascript:alert(1)", "https://evil.example/x.png", "//evil.example/x.png"]) assert.equal(iconSrc(bad), null);
});
test("iconSrc: an app's own assets folder is allowed, nothing outside it", () => {
  assert.equal(iconSrc("assets/crates/founders.png"), "assets/crates/founders.png");
  for (const bad of ["assets/../secret.png", "assets/x.html", "other/a.png"]) assert.equal(iconSrc(bad), null);
});
test("iconOf reads icon_url first, then icon", () => {
  assert.equal(iconOf({}), null);
  assert.match(iconOf({ icon: "/api/icons/3.png" }), /3\.png$/);
  assert.match(iconOf({ icon_url: "/api/icons/4.png", icon: "/api/icons/3.png" }), /4\.png$/);
});
