// Undo and redo for records that can be changed, added and removed, pure apart from the three calls you give it. A record that is
// removed and added again gets a new id; older steps follow it.
import { createHistory } from "./undo-stack.mjs";

/**
 * @param {{ change: (id: string, values: any) => any, create: (body: any) => Promise<string | null>, remove: (id: string) => Promise<boolean>, limit?: number }} o
 * create answers the new id, remove whether it worked.
 */
export function createRecordHistory({ change, create, remove, limit }) {
  const history = createHistory({ limit }), moved = new Map();
  const now = (id) => { while (moved.has(id)) id = moved.get(id); return id; };
  let working = false;
  async function apply(kind, id, side) {
    if (kind === "change") { change(now(id), side); return true; }
    if (side.remove) return remove(now(id));
    const made = await create(side.add);
    if (!made) return false;
    moved.set(now(id), made);
    return true;
  }
  async function step(way) {
    if (working) return false;
    const entry = history[way]();
    if (!entry) return false;
    working = true;
    const ok = await apply(entry.kind, entry.id, way === "undo" ? entry.before : entry.after);
    working = false;
    if (!ok) history[way === "undo" ? "redo" : "undo"]();   // it did not happen, so the step stays where it was
    return ok;
  }
  return {
    changed: (id, label, before, after, merge) => history.push({ kind: "change", id: now(id), label, before, after, merge }),
    added: (id, label, body) => history.push({ kind: "record", id, label, before: { remove: true }, after: { add: body } }),
    removed: (id, label, body) => history.push({ kind: "record", id, label, before: { add: body }, after: { remove: true } }),
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  };
}
