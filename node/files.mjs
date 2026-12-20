// Shared file helpers for local web apps: atomic writes, JSON reads with a fallback, safe names and time stamps.
import { readFile, writeFile, rename, mkdir, unlink } from "node:fs/promises";
import { dirname } from "node:path";

/** A safe file-name stem: lower-case letters, digits and dashes. */
export const slug = (s, fallback = "item") => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || fallback;

/** Local time as YYYY.MM.DD.HH.MM.SS, for folder and file names that sort in time order. */
export function stampOf(iso) {
  const d = iso ? new Date(iso) : new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}.${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
}

/** Writes a file atomically: a temporary file first, then a rename, so a crash never leaves half a file. */
export async function writeAtomic(file, text) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${++seq}.tmp`;   // one temp file per write: two writes in the same millisecond must not share it
  await writeFile(tmp, text, "utf8");
  // Windows refuses a rename onto a file that is open for a moment: try again a few times
  for (let i = 0; ; i++) {
    try { await rename(tmp, file); return; }
    catch (e) { if (i >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(/** @type {any} */ (e).code)) { await unlink(tmp).catch(() => {}); throw e; } await new Promise((r) => setTimeout(r, 20 * (i + 1))); }
  }
}
let seq = 0;

/** Reads a JSON file (a byte-order mark is fine), or returns the fallback when it is missing or broken. */
export async function readJsonFile(file, fallback) {
  try { return JSON.parse((await readFile(file, "utf8")).replace(/^﻿/, "")); } catch { return fallback; }
}
