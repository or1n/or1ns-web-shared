// JSON files that know their own version, so an older file is upgraded instead of misread.
//   { "schema": 2, "updated_at": "...", "data": { ... } }
// readVersioned(file, { schema, migrations, fallback }): reads, runs every migration from the file's version up to `schema`
//   (migrations[n] turns version n data into version n + 1), and returns the data. A file without "schema" is version 0.
// writeVersioned(file, data, schema): writes atomically (temp file, then rename), so a crash never leaves half a file.
import { readFileSync } from "node:fs";
import { writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { dirname } from "node:path";

/** Pure: brings parsed file content up to `schema`. Returns { data, from, changed }. */
export function upgrade(raw, schema, migrations = {}) {
  const versioned = raw && typeof raw === "object" && !Array.isArray(raw) && Number.isInteger(raw.schema) && "data" in raw;
  let v = versioned ? raw.schema : 0;
  let data = versioned ? raw.data : raw;
  const from = v;
  if (v > schema) throw new Error(`file is version ${v}, this program knows up to ${schema}: update the program`);
  while (v < schema) {
    const step = migrations[v];
    data = step ? step(data) : data;
    v++;
  }
  return { data, from, changed: from !== schema || !versioned };
}

export function readVersioned(file, { schema = 1, migrations = {}, fallback = {} } = {}) {
  let raw;
  try { raw = JSON.parse(readFileSync(file, "utf8")); } catch { return structuredClone(fallback); }
  return upgrade(raw, schema, migrations).data ?? structuredClone(fallback);
}

export async function writeVersioned(file, data, schema = 1) {
  await mkdir(dirname(file), { recursive: true });
  // one temp file per write: two writes of the same file in one process must not share it (Windows answers EPERM when the second rename finds it gone)
  const tmp = `${file}.${process.pid}.${++seq}.tmp`;
  await writeFile(tmp, JSON.stringify({ schema, updated_at: new Date().toISOString(), data }));
  // Windows refuses a rename onto a file another request has open for a moment: try again a few times
  for (let i = 0; ; i++) {
    try { await rename(tmp, file); return; }
    catch (e) { if (i >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(/** @type {any} */ (e).code)) { await unlink(tmp).catch(() => {}); throw e; } await new Promise((r) => setTimeout(r, 20 * (i + 1))); }
  }
}
let seq = 0;
