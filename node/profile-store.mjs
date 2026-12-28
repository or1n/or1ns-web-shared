// One JSON file of data per profile: "main" in the folder itself, others under profiles/<name>/. Versioned (versioned-json.mjs),
// writes run one at a time, and the first change of a day keeps a dated copy of what was there (the newest `keep` copies stay).
//   const store = createProfileStore({ dir, name: "maker", empty: () => ({ items: [] }) });
//   await store.mutate("main", (data) => { data.items.push(x); });   // return { error } to save nothing
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readdir, copyFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { readVersioned, writeVersioned } from "./versioned-json.mjs";

export const PROFILE_RE = /^[a-z0-9][a-z0-9-]{0,30}$/;

/** @param {{ dir: string, name: string, empty: () => any, schema?: number, migrations?: Record<number, (d: any) => any>, keep?: number, example?: string }} o */
export function createProfileStore({ dir, name, empty, schema = 1, migrations = {}, keep = 30, example = "demo" }) {
  const base = (p) => (p === "main" ? dir : join(dir, "profiles", p));
  const file = (p) => join(base(p), `${name}.json`);
  const read = (p) => readVersioned(file(p), { schema, migrations, fallback: empty() });
  const dated = new RegExp(`^${name}-\\d{4}-\\d{2}-\\d{2}\\.json$`);
  let queue = Promise.resolve();
  const serial = (fn) => { const r = queue.then(fn, fn); queue = r.catch(() => {}); return r; };

  return {
    dir, base, read,
    hasData: (p) => existsSync(file(p)),
    /** Your own data first ("main", else the first named profile with data), else the example. */
    defaultProfile() {
      if (existsSync(file("main"))) return "main";
      const all = join(dir, "profiles");
      const own = existsSync(all) ? readdirSync(all).filter((n) => n !== example && PROFILE_RE.test(n) && existsSync(file(n))).sort()[0] : undefined;
      return own ?? example;
    },
    async profiles() {
      const dirs = await readdir(join(dir, "profiles"), { withFileTypes: true }).catch(() => []);
      return ["main", ...dirs.filter((d) => d.isDirectory() && PROFILE_RE.test(d.name)).map((d) => d.name).sort()];
    },
    mutate: (p, fn) => serial(async () => {
      const data = read(p);
      const out = await fn(data);
      if (out?.error) return out;
      const backups = join(base(p), "backups");
      await mkdir(backups, { recursive: true });
      const copy = join(backups, `${name}-${new Date().toISOString().slice(0, 10)}.json`);
      if (!(await stat(copy).catch(() => null)) && (await stat(file(p)).catch(() => null))) {
        await copyFile(file(p), copy);
        for (const old of (await readdir(backups)).filter((f) => dated.test(f)).sort().slice(0, -keep)) await rm(join(backups, old), { force: true });
      }
      await writeVersioned(file(p), data, schema);
      return out ?? {};
    }),
  };
}
