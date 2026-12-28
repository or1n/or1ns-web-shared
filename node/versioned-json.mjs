// JSON files that know their own version, so an older file is upgraded instead of misread.
//   { "schema": 2, "updated_at": "...", "data": { ... } }
// readVersioned(file, { schema, migrations, fallback }): reads, runs every migration from the file's version up to `schema`
//   (migrations[n] turns version n data into version n + 1), and returns the data. A file without "schema" is version 0.
// writeVersioned(file, data, schema): writes atomically (files.mjs writeAtomic), so a crash never leaves half a file.
import { readFileSync } from "node:fs";
import { writeAtomic, parseStored } from "./files.mjs";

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

// Only a missing file gives the fallback; an unreadable or damaged one throws (files.mjs), unless damaged is "fallback".
export function readVersioned(file, { schema = 1, migrations = {}, fallback = {}, damaged = "throw" } = {}) {
  let text, raw;
  try { text = readFileSync(file, "utf8"); } catch (e) { if (e.code === "ENOENT") return structuredClone(fallback); throw e; }
  try { raw = parseStored(file, text); } catch (e) { if (damaged === "fallback") return structuredClone(fallback); throw e; }
  return upgrade(raw, schema, migrations).data ?? structuredClone(fallback);
}

export async function writeVersioned(file, data, schema = 1) {
  await writeAtomic(file, JSON.stringify({ schema, updated_at: new Date().toISOString(), data }));
}
