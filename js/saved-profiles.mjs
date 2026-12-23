// Named profiles the person saves of one part of an app ("how my alerts are set up now") and puts back later. The store is DOM-free; the card is
// lit-html. Stored in localStorage (central-store.mjs mirrors it to the hub, so a cleared browser gets it back). The app supplies take() and apply().
import { html, nothing } from "./view.mjs";

export const MAX_PROFILES = 30;
export const cleanName = (name) => String(name ?? "").trim().replace(/\s+/g, " ").slice(0, 40);

/** @param {{ key: string, storage?: Pick<Storage, "getItem" | "setItem">, now?: () => number }} o */
export function createProfiles({ key, storage = localStorage, now = () => Date.now() }) {
  const read = () => { try { const v = JSON.parse(storage.getItem(key) || "[]"); return Array.isArray(v) ? v.filter((p) => p && typeof p.name === "string" && p.data) : []; } catch { return []; } };
  const write = (list) => { try { storage.setItem(key, JSON.stringify(list)); return true; } catch { return false; } };   // false = the browser's storage is full
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  return {
    list: read,
    find: (name) => read().find((p) => same(p.name, cleanName(name))) ?? null,
    /** Saves data under name, replacing a profile of the same name. */
    save(name, data) {
      const n = cleanName(name); if (!n) return false;
      const list = read(), item = { name: n, at: now(), data: structuredClone(data) }, i = list.findIndex((p) => same(p.name, n));
      if (i >= 0) list[i] = item; else if (list.length >= MAX_PROFILES) return false; else list.push(item);
      return write(list);
    },
    /** False when the new name is empty or taken by another profile. */
    rename(from, to) {
      const list = read(), n = cleanName(to), p = list.find((x) => same(x.name, from));
      if (!p || !n || list.some((x) => x !== p && same(x.name, n))) return false;
      p.name = n; return write(list);
    },
    /** Returns a function that puts the removed profile back where it was. */
    remove(name) {
      const list = read(), i = list.findIndex((p) => same(p.name, name)); if (i < 0) return () => false;
      const [gone] = list.splice(i, 1); write(list);
      return () => { const l = read(); l.splice(i, 0, gone); return write(l); };
    },
  };
}

/** @param {{ profiles: ReturnType<typeof createProfiles>, hint: string, take: () => any, apply: (data: any) => void | Promise<void>, toast: (text: string, o?: any) => void, confirm: (title: string, text: string, ok: string) => Promise<boolean>, redraw: () => void }} o */
export function profilesCard({ profiles, hint, take, apply, toast, confirm, redraw }) {
  const save = async (name) => {
    if (profiles.find(name) && !(await confirm(`Replace "${cleanName(name)}"?`, "The saved profile gets what is on screen now.", "Replace"))) return false;
    const ok = profiles.save(name, take());
    toast(ok ? `Saved "${cleanName(name)}"` : `Not saved: ${MAX_PROFILES} profiles at most, and the browser needs room`, { tone: ok ? "ok" : "warn" });
    redraw(); return ok;
  };
  const submit = async (e) => { e.preventDefault(); const input = /** @type {HTMLInputElement} */ (e.currentTarget.elements.namedItem("profile")); if (!cleanName(input.value)) { input.focus(); return toast("Give the profile a name first", { tone: "warn" }); } if (await save(input.value)) input.value = ""; };
  const list = profiles.list();
  return html`<section class="ui-profiles" aria-label="Profiles"><h2>Profiles</h2><p class="note">${hint}</p>
    <form class="row" @submit=${submit}><input class="input" name="profile" maxlength="40" placeholder="Name, for example Bossing" aria-label="Name for the new profile" autocomplete="off"><button class="btn btn--primary" type="submit">Save</button></form>
    ${list.length ? html`<ul class="ui-profiles__list">${list.map((p) => html`<li>
      <input class="input" .value=${p.name} maxlength="40" aria-label=${"Name of " + p.name} title="Type to rename" @change=${(e) => { if (!profiles.rename(p.name, e.target.value)) { toast("That name is empty or already used", { tone: "warn" }); e.target.value = p.name; } redraw(); }}>
      <button class="btn btn--sm" type="button" title="Put this profile back" @click=${async () => { await apply(p.data); toast(`Loaded "${p.name}"`, { tone: "ok" }); redraw(); }}>Load</button>
      <button class="btn btn--sm" type="button" title="Overwrite it with what is on screen now" @click=${() => save(p.name)}>Update</button>
      <button class="btn btn--sm btn--danger" type="button" @click=${() => { const undo = profiles.remove(p.name); toast(`Deleted "${p.name}"`, { action: { label: "Undo", run: () => { undo(); redraw(); } } }); redraw(); }}>Delete</button></li>`)}</ul>` : nothing}</section>`;
}
