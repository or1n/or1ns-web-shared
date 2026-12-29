// Names kept once in the hub (organisations, products, category names), offered while typing in any app. Where no hub is mounted,
// or the profile has none, the field works as before. Use: hubNames(() => profile) once, then <input list="hub-parties">.

/** The <datalist> ids, by kind. */
export const HUB_LISTS = { parties: "hub-parties", products: "hub-products" };
const loaded = new Map();

/** Fetches the lists once per profile; empty lists when there is no hub. `categories`: the owner's own category names, { key: { nl, en } }. */
export function fetchHubNames(profile, { base = "/health/api/hub/names", get = globalThis.fetch } = {}) {
  let p = loaded.get(profile);
  if (!p) {
    p = get(`${base}?profile=${encodeURIComponent(profile)}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
      .then((/** @type {any} */ j) => ({
        parties: [...(j.parties ?? [])].map(String), products: [...(j.products ?? [])].map(String),
        categories: Object.fromEntries([...(j.categories ?? [])].map((c) => [String(c.key), { nl: String(c.nl || ""), en: String(c.en || "") }])),
      }));
    loaded.set(profile, p);
  }
  return p;
}

/** Keeps the two datalists on the page filled for the profile returned by `profile()`. Call again after a profile switch. */
export async function hubNames(profile, o = {}) {
  const names = await fetchHubNames(profile(), o);
  for (const [kind, id] of Object.entries(HUB_LISTS)) {
    let list = document.getElementById(id);
    if (!list) { list = document.createElement("datalist"); list.id = id; document.body.append(list); }
    list.replaceChildren(...names[kind].map((value) => Object.assign(document.createElement("option"), { value })));
  }
  return names;
}
