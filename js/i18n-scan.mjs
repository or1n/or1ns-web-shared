// Finds user-visible English text written straight into lit-html templates (html`...`) and UI sinks, for the i18n scan tests and the migration codemod.
// Node only (uses the TypeScript parser from the repo's dev dependencies). A finding is { file, kind, text, start, end, attr? }:
//   kind "text"  a text node of an html`` template (bounded by tags or by ${...})   kind "attr"  title / aria-label / placeholder / alt / label value
//   kind "sink"  a string literal given to .textContent / .title / .placeholder / alert / confirm / prompt (and the `sinks` option)
// Only text with a word of 3 or more letters counts as English; t("key") calls, ids, classes and data are never findings.
const ATTRS = new Set(["title", "aria-label", "placeholder", "alt", "label", "aria-description"]);
const WORD = /[A-Za-z]{3,}/;
const strip = (s) => s.replace(/&[a-z#0-9]+;/gi, " ").replace(/\u0001/g, " ");

/** Splits the parts of one template into markup runs. Pure: parts = [{ text, start }] (start = offset in the source of the first char of text). */
export function markupFindings(parts) {
  const out = []; let inTag = false, quote = null, attr = "", aStart = -1, aBuf = "", tagBuf = "";
  parts.forEach((p, pi) => {
    const s = p.text; let i = 0, tStart = 0;
    const flushText = (end) => { // text run s[tStart..end) outside tags
      const raw = s.slice(tStart, end), trimmed = raw.trim();
      if (trimmed && WORD.test(strip(trimmed))) { const lead = raw.length - raw.trimStart().length; out.push({ kind: "text", text: trimmed, start: p.start + tStart + lead, end: p.start + tStart + lead + trimmed.length, edgeL: tStart === 0 && pi > 0 && !raw.startsWith(" ") && false }); }
    };
    while (i < s.length) {
      const ch = s[i];
      if (!inTag) {
        if (ch === "<" && /[A-Za-z/!]/.test(s[i + 1] ?? "")) { flushText(i); inTag = true; quote = null; tagBuf = ""; i++; continue; }
        i++; continue;
      }
      if (quote) { if (ch === quote) { const v = aBuf; if (ATTRS.has(attr) && v.trim() && WORD.test(strip(v))) out.push({ kind: "attr", attr, text: v.trim(), start: aStart + (v.length - v.trimStart().length), end: aStart + (v.length - v.trimStart().length) + v.trim().length }); quote = null; attr = ""; aBuf = ""; } else aBuf += ch; i++; continue; }
      if (ch === '"' || ch === "'") { const m = tagBuf.match(/([\w:-]+)\s*=\s*$/); attr = m ? m[1].toLowerCase() : ""; quote = ch; aBuf = ""; aStart = p.start + i + 1; tagBuf += ch; i++; continue; }
      if (ch === ">") { inTag = false; tStart = i + 1; i++; continue; }
      tagBuf += ch; i++;
    }
    if (!inTag) flushText(s.length);
    else if (quote) { aBuf += "\u0001"; }   // an expression inside a quoted attribute value: not a plain literal
    else tagBuf += "\u0001";
    // the next part starts right after an expression
    if (quote) { /* keep collecting: the attribute value continues past the expression, so it is never an exact literal */ }
  });
  return out;
}

/** Reads a template literal starting at the backtick at src[i]; returns { parts: [{text,start}], end } (end = index after the closing backtick). Nested html`` templates inside ${...} are reported through onNested. */
function readTemplate(src, i, onNested) {
  const parts = []; let j = i + 1, start = j;
  while (j < src.length) {
    const ch = src[j];
    if (ch === "\\") { j += 2; continue; }
    if (ch === "`") { parts.push({ text: src.slice(start, j), start }); return { parts, end: j + 1 }; }
    if (ch === "$" && src[j + 1] === "{") {
      parts.push({ text: src.slice(start, j), start }); j += 2; let depth = 1;
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === "{") depth++; else if (c === "}") depth--;
        else if (c === '"' || c === "'") { const q = c; j++; while (j < src.length && src[j] !== q) { if (src[j] === "\\") j++; j++; } }
        else if (c === "`") { const tagged = /\b(html|svg)$/.test(src.slice(Math.max(0, j - 4), j)); const r = readTemplate(src, j, onNested); if (tagged) onNested(r.parts); j = r.end - 1; }
        j++;
      }
      start = j; continue;
    }
    j++;
  }
  return { parts, end: j };
}

export function scanSource(src, { file = "", sinks = [] } = {}) {
  const found = []; const push = (parts) => { for (const f of markupFindings(parts)) found.push({ file, ...f }); };
  // html`...` and svg`...` templates (top level and nested)
  const re = /\b(?:html|svg)`/g; let m;
  while ((m = re.exec(src))) { const r = readTemplate(src, m.index + m[0].length - 1, push); push(r.parts); re.lastIndex = r.end; }
  // UI sinks written as plain string literals
  const names = ["alert", "confirm", "prompt", ...sinks].join("|");
  const sinkRe = new RegExp("(?:\\.(?:textContent|innerText|title|placeholder)\\s*=\\s*|\\b(?:" + names + ")\\(\\s*|setAttribute\\(\\s*[\"'](?:title|aria-label|placeholder)[\"']\\s*,\\s*)([\"'`])((?:\\\\.|(?!\\1).)*)\\1", "g");
  while ((m = sinkRe.exec(src))) { const text = m[2]; if (WORD.test(text) && !(m[1] === "`" && text.includes("${"))) { const st = m.index + m[0].length - 1 - text.length; found.push({ file, kind: "sink", text, start: st, end: st + text.length, quote: m[1] }); } }
  // properties the shared feedback and dialog helpers show: ask({ title, text, ok, cancel, note }), emptyState({ what, hint }), toast options
  const propRe = /\b(?:what|hint|title|text|ok|cancel|label|note|message|heading)\s*:\s*(["'`])((?:\\.|(?!\1).)*)\1/g;
  while ((m = propRe.exec(src))) { const text = m[2]; if (WORD.test(text) && !(m[1] === "`" && text.includes("${")) && !found.some((x) => x.start === m.index + m[0].length - 1 - text.length)) { const st = m.index + m[0].length - 1 - text.length; found.push({ file, kind: "sink", text, start: st, end: st + text.length, quote: m[1] }); } }
  return found.sort((x, y) => x.start - y.start);
}

/** Counts findings per fragment: { "text": n }. */
export const tally = (findings) => { const o = {}; for (const f of findings) o[f.text] = (o[f.text] ?? 0) + 1; return o; };
