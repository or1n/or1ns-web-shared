// Phrase translation: the base (English) text is the key, "{}" stands for a changing part. For text that is built in many places (advice from a
// rules file, a server message, a column tip) and so is not drawn with t("key"). Feeds the DOM pass (i18n-dom.mjs): { words, patterns } for translatePage.
//   const { words, patterns } = compilePhrases({ "Nothing here.": "Niets hier.", "{} days ago": "{} dagen geleden" });
// Dutch text takes the parts in order with "{}", or by number with "{2} ... {1}". A part that is itself a phrase is translated too. DOM-free.
const HOLE = "{}";
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function compilePhrases(pairs) {
  const words = {}, open = [];
  for (const [en, nl] of Object.entries(pairs)) {
    if (!en.includes(HOLE)) { words[norm(en)] = nl; continue; }
    const bits = norm(en).split(HOLE);
    if (bits.join("").replace(/[^A-Za-z]/g, "").length < 2) continue;   // too little fixed text to recognise safely
    open.push({ re: new RegExp(`^${bits.map(escapeRe).join("(.*?)")}$`), nl, weight: bits.join("").length });
  }
  open.sort((a, b) => b.weight - a.weight);   // the most specific pattern first
  const one = (s) => {
    const k = norm(s);
    if (Object.hasOwn(words, k)) return words[k];
    for (const p of open) { const m = k.match(p.re); if (m) return fill(p.nl, m.slice(1)); }
    return null;
  };
  const fill = (nl, parts) => { let i = 0; return nl.replace(/\{(\d*)\}/g, (all, n) => { const v = parts[n ? Number(n) - 1 : i++] ?? ""; const t = one(v); return t == null ? v : v.replace(norm(v), () => t); }); };
  return { words, patterns: open.map((p) => [p.re, (m, ...g) => fill(p.nl, g)]), translate: one };
}

/** A text made of several sentences, each translated on its own; null when none of them is known. */
export function bySentence(text, translate) {
  const bits = norm(text).split(/(?<=[.!?…])\s+(?=[A-Z0-9"(])/);
  if (bits.length < 2) return null;
  let hit = false;
  const out = bits.map((b) => { const t = translate(b); if (t != null) hit = true; return t ?? b; });
  return hit ? out.join(" ") : null;
}
