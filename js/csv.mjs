// CSV reading shared by the market apps (pots, cash). Pure: no DOM, no Node built-ins.

/** Split one CSV record into fields, honouring double quotes. */
export function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * Numbers as market sites write them: "1,745" -> 1745, "~139" -> 139, "12.2K" -> 12200, "2.36M" -> 2360000,
 * "1.36B" -> 1360000000, "−7%" -> -7; "–", "—", "" and "No data" -> null. Trailing text is ignored.
 */
export function parseNumber(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/^[~≈]\s*/, "").replace(/[−–]/g, "-").replace(/,/g, "");
  if (!s || s === "-" || s === "—" || /^no data$/i.test(s)) return null;
  const m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*([KkMmBb%]?)/);
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase()] || 1;
  return Math.round(parseFloat(m[1]) * mult * 1e6) / 1e6;
}

/** Whole CSV text -> { headers, rows }; rows are objects keyed by header. Sort arrows in titles are dropped. */
export function parseCsv(text) {
  const lines = String(text).replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
  if (lines.length < 2) throw new Error("CSV has no data rows");
  const headers = splitCsvLine(lines[0].replace(/^﻿/, "")).map((h) => h.replace(/[◆◇▲▼△▽↑↓]/g, "").trim());
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => (obj[h] = cells[i] ?? ""));
    return obj;
  });
  return { headers, rows };
}

/** Read several picked files as text, in the order picked. */
export const readFiles = (files) => Promise.all([...files].map((f) => f.text().then((text) => ({ name: f.name, text }))));
