// Every tile (a .tile-surface with a .tile__head) can be closed and opened: a chevron in its header, remembered per app and title.
// Works for tiles drawn later too (MutationObserver). Keyboard: the chevron is a real button; aria-expanded tells screen readers.
import { html, render } from "./view.mjs";
const KEY = "msc.collapsed.v1";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* storage blocked */ } };
// the Wiki and Maple Watch moved from /hub/ to their own paths: they keep the old name, so closed tiles stay closed
const pageKey = () => (location.pathname.split("/")[1] || "app").replace(/^(wiki|maple-watch)$/, "hub");
const label = (tile, head) => `${pageKey()}|${(head.querySelector(".tile__title, h2, h3")?.textContent || tile.id || tile.getAttribute("aria-label") || "").trim().slice(0, 60)}`;

/**
 * The shared section header, whatever the app drew (U6): a section (.tile-surface) with no .tile__head gets one built from what it has: data-title (and data-sub),
 * else its first heading (h2-h4 or .hero__name, moved up so links and live text stay), else the summary of a <details> (the note in muted/small text becomes the
 * subtitle). The title is then on its own row, the subtitle on the next, and the chevron on the right (enhance below). A <details> section is opened and its summary
 * hidden: the chevron opens and closes it, and one that started closed stays closed until opened (data-closed). Sections with no title at all are left alone.
 */
function normalize(tile) {
  if (tile.dataset.normalized || tile.querySelector(":scope > .tile__head") || tile.classList.contains("no-collapse")) return;
  const details = tile.tagName === "DETAILS", sum = details ? tile.querySelector(":scope > summary") : null;
  const lead = tile.querySelector(":scope > :is(h2, h3, h4, .hero__name)");
  let title = null, sub = tile.dataset.sub || "";
  if (tile.dataset.title) { title = document.createElement("h2"); title.textContent = tile.dataset.title; }
  else if (lead) { title = lead; lead.classList.remove("hero__name"); }
  else if (sum) {
    const clone = /** @type {HTMLElement} */ (sum.cloneNode(true)), note = sum.querySelector(".muted, .small");
    clone.querySelectorAll(".muted, .small, svg, img").forEach((n) => n.remove());
    const text = clone.textContent?.replace(/\s+/g, " ").trim() || ""; if (!text) return;
    title = document.createElement("h2"); title.textContent = text; if (note && !sub) sub = note.textContent?.trim() || "";
  }
  if (!title) return;
  tile.dataset.normalized = "1"; title.classList.add("tile__title");
  const head = document.createElement("header"), box = document.createElement("div"); head.className = "tile__head"; box.append(title);
  if (sub) { const p = document.createElement("p"); p.className = "tile__sub"; p.textContent = sub; box.append(p); }
  head.append(box);
  if (!tile.classList.contains("pad") && !tile.querySelector(":scope > .tile__body")) {   // the content goes into the standard padded body (a section the app pads itself is left as it is)
    const body = document.createElement("div"); body.className = "tile__body"; while (tile.firstChild && tile.firstChild !== sum) body.append(tile.firstChild); if (sum) while (sum.nextSibling) body.append(sum.nextSibling); tile.prepend(head); tile.append(body);
  } else tile.prepend(head);
  if (details) { const d = /** @type {HTMLDetailsElement} */ (tile); if (!d.open) tile.setAttribute("data-closed", ""); d.open = true; if (sum) sum.hidden = true; }
}

function enhance(tile) {
  if (tile.dataset.collapsible) return;
  normalize(tile);
  const head = tile.querySelector(":scope > .tile__head");
  if (!head || tile.classList.contains("no-collapse")) return;
  tile.dataset.collapsible = "1";
  const key = label(tile, head), state = load();
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "tile__toggle"; render(html`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`, btn);
  const set = (closed, remember = true) => { tile.classList.toggle("is-collapsed", closed); btn.setAttribute("aria-expanded", String(!closed)); btn.setAttribute("aria-label", (closed ? "Open " : "Close ") + key.split("|")[1]); btn.title = closed ? "Open" : "Close"; if (remember) { const s = load(); if (closed) s[key] = 1; else if (tile.hasAttribute("data-closed")) s[key] = 0; else delete s[key]; save(s); } };   // data-closed: closed until the user opens it; the choice is kept either way
  btn.addEventListener("click", (e) => { e.stopPropagation(); set(!tile.classList.contains("is-collapsed")); });
  head.append(btn);
  // a <details> tile stays natively open (its header lives inside it); if app code closes it (removeAttribute("open")), show that as collapsed so the chevron and the content agree
  if (tile instanceof HTMLDetailsElement) tile.addEventListener("toggle", () => { if (!tile.open) { tile.open = true; set(true, false); } });
  set(state[key] === undefined ? tile.hasAttribute("data-closed") : !!state[key], false);
}

/**
 * Sections and tables: any element with data-collapse="<name>" collapses on its first heading (h2–h4, or .collapse-head),
 * remembered per app. openSection(el) opens one (for buttons that jump to it).
 */
function enhanceHead(sec) {
  if (sec.dataset.collapseReady) return;
  const head = sec.querySelector(":scope > .collapse-head, :scope > h2, :scope > h3, :scope > h4, :scope > header"); if (!head) return;
  sec.dataset.collapseReady = "1"; head.classList.add("collapse-head"); head.tabIndex = 0; head.setAttribute("role", "button");
  const key = `${pageKey()}|sec|${sec.dataset.collapse || head.textContent.trim().slice(0, 60)}`;
  const set = (closed, remember = true) => { sec.classList.toggle("is-collapsed", closed); head.setAttribute("aria-expanded", String(!closed)); if (remember) { const s = load(); if (closed) s[key] = 1; else delete s[key]; save(s); } };
  head.addEventListener("click", (e) => { if (e.target.closest("button, a, input, select, label")) return; set(!sec.classList.contains("is-collapsed")); });
  head.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(!sec.classList.contains("is-collapsed")); } });
  sec._setCollapsed = set; set(!!load()[key], false);
}
export function openSection(sec) { if (sec?._setCollapsed) sec._setCollapsed(false); else sec?.classList.remove("is-collapsed", "is-collapsed"); }

export function enableCollapse(root = document) {
  const runHeads = () => root.querySelectorAll("[data-collapse]").forEach(enhanceHead);
  runHeads(); new MutationObserver(() => requestAnimationFrame(runHeads)).observe(root.body || root, { childList: true, subtree: true });
  const run = () => root.querySelectorAll(".tile-surface").forEach(enhance);
  run();
  let t = 0;
  new MutationObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(run); }).observe(root.body || root, { childList: true, subtree: true });
}
