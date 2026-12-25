import test from "node:test";
import assert from "node:assert/strict";
import { itemHref } from "./item-link.mjs";

test("itemHref: an id wins, else the encoded name", () => {
  assert.match(itemHref({ id: 274, name: "Elixir" }), /\/wiki\/item\.html\?id=274$/);
  assert.match(itemHref({ name: "Dark Scroll for Gloves [60%]" }), /\/wiki\/item\.html\?name=Dark%20Scroll%20for%20Gloves%20%5B60%25%5D$/);
  assert.match(itemHref({ id: "x", name: "A&B" }), /name=A%26B$/);
});
