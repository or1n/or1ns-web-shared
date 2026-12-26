import test from "node:test";
import assert from "node:assert/strict";
import { createKeeper } from "./keep-nodes.mjs";

// the least of a document the keeper needs: parts are connected while they have a parent that is
function page(ids) {
  const el = (id) => ({ id, hidden: true, parent: null, kids: [], get isConnected() { return this === body || !!this.parent?.isConnected; },
    append(n) { n.remove(); n.parent = this; this.kids.push(n); }, remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); this.parent = null; } });
  const body = el("body"), all = ids.map((id) => { const n = el(id); body.append(n); return n; });
  const find = (n, id) => (n.id === id ? n : n.kids.map((k) => find(k, id)).find(Boolean));
  return { body, all, createElement: () => el(""), getElementById: (id) => find(body, id) || null };
}

test("a part taken out of the page is found again, parked out of sight", () => {
  const doc = page(["card"]), k = createKeeper(doc), card = k.node("card");
  assert.equal(card.hidden, false);
  card.remove();   // the next view dropped it
  assert.equal(doc.getElementById("card"), null);
  k.park();
  assert.equal(doc.getElementById("card"), card);
  assert.equal(card.parent.hidden, true);
  assert.equal(k.node("card"), card);
});

test("a part in view is left where it is, and an unknown id is null", () => {
  const doc = page(["card"]), k = createKeeper(doc), card = k.node("card");
  k.park();
  assert.equal(card.parent, doc.body);
  assert.equal(k.node("nothing"), null);
});
