// Instant saves: the screen changes the moment you click, the server is told in the background,
// and if the server says no the change is undone and an error toast says why.
//
//   import { saveInstantly } from "/shared/js/save.mjs";
//   await saveInstantly({
//     apply:  () => { item.done = true; draw(); },            // change the screen now
//     undo:   () => { item.done = false; draw(); },           // put it back if the save fails
//     send:   () => api("items/7", { method: "POST", body }),  // the request; throw or return a non-ok Response to fail
//     what:   "Saving the item",                              // used in the error message
//   });
//
// Many quick changes to one thing (typing in a field) can share a key: only the newest is sent, after `wait` ms.

/**
 * @param {{ apply: () => void, undo: () => void, send: () => Promise<any>, what?: string, key?: string, wait?: number,
 *           onError?: (message: string) => void }} o
 * @returns {Promise<boolean>} true when the server took it
 */
export async function saveInstantly({ apply, undo, send, what = "Saving", key, wait = 0, onError }) {
  apply();
  if (key) {
    const mine = (latest.get(key) ?? 0) + 1;
    latest.set(key, mine);
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (latest.get(key) !== mine) return true;   // a newer change to the same thing replaces this one
  }
  try {
    const r = await send();
    if (r && typeof r === "object" && "ok" in r && r.ok === false) throw new Error(await reason(r));
    return true;
  } catch (e) {
    undo();
    const msg = `${what} failed: ${e instanceof Error ? e.message : String(e)}. The change was undone.`;
    if (onError) onError(msg);
    else (await import("./feedback.mjs")).toast(msg, { tone: "bad" });
    return false;
  }
}
/** @type {Map<string, number>} */
const latest = new Map();

async function reason(r) {
  try { const j = await r.clone().json(); if (j?.error) return String(j.error); } catch { /* not JSON */ }
  return `the server answered ${r.status ?? "no"}`;
}
