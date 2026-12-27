import { test } from "node:test";
import assert from "node:assert/strict";
import { createRecordHistory } from "./record-history.mjs";

function setup() {
  const items = new Map([["a", { x: 0 }]]);
  let n = 0;
  const history = createRecordHistory({
    change: (id, values) => Object.assign(items.get(id), values),
    create: async (body) => { const id = `n${++n}`; items.set(id, { ...body }); return id; },
    remove: async (id) => items.delete(id),
  });
  const move = (id, x) => { history.changed(id, id, { x: items.get(id).x }, { x }); items.get(id).x = x; };
  return { items, history, move };
}

test("undo takes back a duplicate before an older move", async () => {
  const { items, history, move } = setup();
  move("a", 10);
  items.set("b", { x: 100 });
  history.added("b", "copy", { x: 100 });
  await history.undo();
  assert.equal(items.has("b"), false);
  assert.equal(items.get("a").x, 10);
  await history.redo();
  assert.equal(items.size, 2);
});
test("undo brings a deleted record back and older steps follow its new id", async () => {
  const { items, history, move } = setup();
  move("a", 10);
  items.delete("a");
  history.removed("a", "a", { x: 10 });
  await history.undo();
  assert.equal(items.get("n1").x, 10);
  await history.undo();
  assert.equal(items.get("n1").x, 0);
});
