// A remembered play / stop switch for a job that should only run when the user says so.
const store = () => (typeof localStorage === "object" ? localStorage : null);

/** createPlayGate(key) -> { on(), set(v), toggle(), subscribe(fn) }. Stopped until it is first started; the choice is remembered. */
export function createPlayGate(key, storage = store()) {
  let on = false; const subs = new Set();
  try { on = storage?.getItem(key) === "1"; } catch { /* no storage: starts stopped */ }
  const set = (v) => {
    const next = !!v; if (next === on) return;
    on = next; try { storage?.setItem(key, on ? "1" : "0"); } catch { /* kept for this page only */ }
    for (const f of subs) f(on);
  };
  return { on: () => on, set, toggle: () => set(!on), subscribe(fn) { subs.add(fn); fn(on); return () => subs.delete(fn); } };
}
