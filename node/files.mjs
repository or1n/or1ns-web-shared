// Shared file helpers for local web apps: atomic writes, JSON reads with a fallback, safe names and time stamps.
import { readFile, open, rename, mkdir, unlink } from "node:fs/promises";
import { copyFileSync, statSync } from "node:fs";
import { basename, dirname } from "node:path";

/** A safe file-name stem: lower-case letters, digits and dashes. */
export const slug = (s, fallback = "item") => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || fallback;

/** Local time as YYYY.MM.DD.HH.MM.SS, for folder and file names that sort in time order. */
export function stampOf(iso) {
  const d = iso ? new Date(iso) : new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}.${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
}

/** Writes a file atomically: a temporary file first, then a rename, flushed to disk, then a rename, so a crash or power cut never leaves half a file. */
export async function writeAtomic(file, text) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${++seq}.tmp`;   // one temp file per write: two writes in the same millisecond must not share it
  const fh = await open(tmp, "w");
  try { await fh.writeFile(text, "utf8"); await fh.sync(); } finally { await fh.close(); }
  // Windows refuses a rename onto a file that is open for a moment: try again a few times
  for (let i = 0; ; i++) {
    try { await rename(tmp, file); return; }
    catch (e) { if (i >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(/** @type {any} */ (e).code)) { await unlink(tmp).catch(() => {}); throw e; } await new Promise((r) => setTimeout(r, 20 * (i + 1))); }
  }
}
let seq = 0;

/** Copies a file that no longer parses to "<file>.corrupt-<time of its last change>", so the next save cannot destroy the only copy. */
export function keepCorrupt(file) {
  try { copyFileSync(file, `${file}.corrupt-${Math.round(statSync(file).mtimeMs)}`); } catch { /* unreadable: nothing to keep */ }
}

/** A file that is there but cannot be understood. It is left in place (with a copy kept aside), so nothing is saved over it. */
export class DamagedFileError extends Error {
  constructor(file) {
    super(`${basename(file)} is damaged, so nothing is saved over it: restore it from the backups folder, or remove it`);
    this.name = "DamagedFileError";
    this.status = 500;
    this.file = file;
  }
}

/** Parses stored JSON (a byte-order mark is fine). A damaged file is kept aside and throws DamagedFileError. */
export function parseStored(file, text) {
  try { return JSON.parse(text.replace(/^\uFEFF/, "")); } catch { keepCorrupt(file); throw new DamagedFileError(file); }
}

/**
 * Reads a JSON file. Only a missing file gives the fallback: a locked or unreadable one throws, and so does a damaged one, so a
 * later save cannot write an empty list over it. `damaged: "fallback"` is for derived data that is rebuilt anyway (never for
 * anything the person typed or imported).
 * @param {string} file @param {any} fallback @param {{ damaged?: "throw" | "fallback" }} [o]
 */
export async function readJsonFile(file, fallback, { damaged = "throw" } = {}) {
  let text;
  try { text = await readFile(file, "utf8"); } catch (e) { if (/** @type {any} */ (e).code === "ENOENT") return fallback; throw e; }
  try { return parseStored(file, text); } catch (e) { if (damaged === "fallback") return fallback; throw e; }
}
