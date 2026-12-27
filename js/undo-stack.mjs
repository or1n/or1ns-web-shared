// Undo / redo history, pure. An entry is { label, before, after } (any data the caller can re-apply). Pushing clears the redo side; a new entry with the
// same `merge` key as the top one (e.g. key nudges of one item) replaces its `after` so a run of nudges is one step. At most `limit` steps.
/** @param {{ limit?: number }} [o] */
export function createHistory({ limit = 50 } = {}) {
  /** @type {{label:string,before:any,after:any,merge?:string}[]} */ let past = [], future = [];
  return {
    push(entry) {
      const top = past[past.length - 1];
      if (entry.merge && top?.merge === entry.merge) top.after = entry.after; else past.push({ ...entry });
      if (past.length > limit) past.shift(); future = [];
    },
    /** The entry to undo (apply its `before`), or null. */
    undo() { const e = past.pop(); if (e) future.push(e); return e || null; },
    /** The entry to redo (apply its `after`), or null. */
    redo() { const e = future.pop(); if (e) past.push(e); return e || null; },
    canUndo: () => past.length > 0, canRedo: () => future.length > 0,
    labels: () => ({ undo: past[past.length - 1]?.label || "", redo: future[future.length - 1]?.label || "" }),
    /** Forgets the entries `gone` picks, for things that no longer exist. */
    drop(gone) { past = past.filter((e) => !gone(e)); future = future.filter((e) => !gone(e)); },
    clear() { past = []; future = []; },
  };
}

/** "undo", "redo" or null for a key press: Ctrl or Cmd with Z, Y or Shift+Z. Text fields keep their own undo. */
export function historyKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return null;
  const k = String(e.key).toLowerCase();
  return k === "y" || (k === "z" && e.shiftKey) ? "redo" : k === "z" ? "undo" : null;
}
