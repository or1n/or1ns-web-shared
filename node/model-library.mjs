// The 3D library: renders and light models made with Blender (shared/blender/), kept in the user data folder, never in a repo.
// An app asks for the entries of one of its own records; only files that index.json lists are ever read. Read only.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { modelError } from "../js/model-3d.mjs";

export const LIBRARY_LIMITS = { items: 2000, views: 12, bytes: 16 * 1024 * 1024 };
const FILE_RE = /^items\/[a-z0-9][a-z0-9-]{0,80}(\.model\.json|\.png)$/;

const listed = (name) => (typeof name === "string" && FILE_RE.test(name) ? name.slice("items/".length) : null);
const words = (v) => String(v ?? "").slice(0, 300);

/** One entry as a page may see it: file names without folders, nothing else from the index. */
const card = (i) => ({
  id: words(i.id), ref: words(i.ref), name: words(i.name),
  model: listed(i.model), render: listed(i.render),
  views: (Array.isArray(i.views) ? i.views : []).slice(0, LIBRARY_LIMITS.views).map(listed).filter(Boolean),
  sizeSource: ["measured", "maker", "estimated"].includes(i.sizeSource) ? i.sizeSource : "estimated",
  sizeNote: words(i.sizeNote),
});

/** @param {{ dir: string }} o  the library folder (normally appFolder("3d-library")) */
export function createModelLibrary({ dir }) {
  async function entries(app, profile) {
    try {
      const data = JSON.parse(await readFile(join(dir, "index.json"), "utf8"));
      return (Array.isArray(data?.items) ? data.items : []).slice(0, LIBRARY_LIMITS.items).filter((i) => i?.app === app && i.profile === profile);
    } catch { return []; }
  }
  /** The bytes of a file an entry of this app and profile lists, or null. */
  async function bytes(app, profile, name) {
    const wanted = `items/${name}`;
    if (!FILE_RE.test(wanted)) return null;
    const known = (await entries(app, profile)).some((i) => i.render === wanted || i.model === wanted || i.views?.includes(wanted));
    if (!known) return null;
    try {
      const buf = await readFile(join(dir, "items", name));
      return buf.length <= LIBRARY_LIMITS.bytes ? buf : null;
    } catch { return null; }
  }
  return {
    /** The library entries of one app and profile. */
    list: async (app, profile) => (await entries(app, profile)).map(card),
    /** A render: PNG bytes or null. */
    picture: (app, profile, name) => (name.endsWith(".png") ? bytes(app, profile, name) : Promise.resolve(null)),
    /** A light model, checked against the viewer's rules, or null. */
    async model(app, profile, name) {
      const buf = name.endsWith(".model.json") ? await bytes(app, profile, name) : null;
      if (!buf) return null;
      try {
        const model = JSON.parse(buf.toString("utf8"));
        return modelError(model) ? null : model;
      } catch { return null; }
    },
  };
}

/** The two read-only routes of an app's library: GET /api/library (the cards) and GET /api/library/<file> (a render or a model).
 * @param {{ add: (r: any) => any }} table  @param {ReturnType<typeof createModelLibrary>} library  @param {string} app
 * @param {(url: URL) => string | null} profileOf */
export function libraryRoutes(table, library, app, profileOf) {
  const bad = (req, res, c, status, error) => c.send(req, res, status, { error });
  table.add({ method: "GET", path: "/api/library", summary: "The Blender renders and models of this app's records.", handler: async (req, res, c) => {
    const profile = profileOf(c.url);
    return profile ? c.send(req, res, 200, { items: await library.list(app, profile) }) : bad(req, res, c, 400, "Bad profile name");
  } });
  table.add({ method: "GET", path: "/api/library/:name", summary: "One listed render (PNG) or light model of the library.", handler: async (req, res, c) => {
    const profile = profileOf(c.url), name = c.params.name;
    if (!profile) return bad(req, res, c, 400, "Bad profile name");
    res.setHeader("Cache-Control", "private, no-cache");
    const picture = await library.picture(app, profile, name);
    if (picture) return c.send(req, res, 200, picture, "image/png");
    const model = await library.model(app, profile, name);
    return model ? c.send(req, res, 200, { model }) : bad(req, res, c, 404, "Not found");
  } });
}
