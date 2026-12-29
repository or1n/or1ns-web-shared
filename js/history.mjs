// Undo and redo for any app: keep copies of a piece of state, step back and forward through them.
// Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y work when bindKeys() is called (not while typing in a field).
//
//   const h = createHistory({ limit: 50, get: () => state.list, set: (v) => { state.list = v; save(); render(); } });
//   h.record("Removed Cape");        // call BEFORE you change the state; the label shows in the buttons' tooltips
//   h.undo(); h.redo();
//   h.bindButtons(undoBtn, redoBtn); h.bindKeys();

const copy = (v) => (typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

/** @param {{ limit?: number, get: () => any, set: (v: any) => void, onChange?: (s: { canUndo: boolean, canRedo: boolean }) => void }} o */
export function createHistory({ limit = 50, get, set, onChange = () => {} }) {
  const past = [];   // { label, value } before each change
  const future = [];
  const buttons = [];

  function changed() {
    for (const [u, r] of buttons) {
      u.disabled = !past.length;
      r.disabled = !future.length;
      const nl = globalThis.document?.documentElement?.lang === "nl";
      u.title = past.length ? `${nl ? "Ongedaan maken" : "Undo"}: ${past[past.length - 1].label} (Ctrl+Z)` : nl ? "Niets om ongedaan te maken" : "Nothing to undo";
      r.title = future.length ? `${nl ? "Opnieuw" : "Redo"}: ${future[future.length - 1].label} (Ctrl+Y)` : nl ? "Niets om opnieuw te doen" : "Nothing to redo";
    }
    onChange({ canUndo: past.length > 0, canRedo: future.length > 0 });
  }

  const api = {
    record(label = "change") {
      past.push({ label, value: copy(get()) });
      if (past.length > limit) past.shift();
      future.length = 0;
      changed();
    },
    undo() {
      const step = past.pop();
      if (!step) return null;
      future.push({ label: step.label, value: copy(get()) });
      set(step.value);
      changed();
      return step.label;
    },
    redo() {
      const step = future.pop();
      if (!step) return null;
      past.push({ label: step.label, value: copy(get()) });
      set(step.value);
      changed();
      return step.label;
    },
    /** Forget every step, e.g. after loading other data. */
    reset() { past.length = 0; future.length = 0; changed(); },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    bindButtons(undoBtn, redoBtn) {
      buttons.push([undoBtn, redoBtn]);
      undoBtn.addEventListener("click", () => api.undo());
      redoBtn.addEventListener("click", () => api.redo());
      changed();
    },
    bindKeys(target = document) {
      target.addEventListener("keydown", (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        if (/** @type {Element} */ (e.target).closest?.("input, textarea, select, [contenteditable]")) return;
        const k = e.key.toLowerCase();
        if (k === "z" && !e.shiftKey) { if (api.undo() != null) e.preventDefault(); }
        else if (k === "y" || (k === "z" && e.shiftKey)) { if (api.redo() != null) e.preventDefault(); }
      });
    },
  };
  return api;
}
