// Every tile (a .tile-surface with a .tile__head) can be closed and opened: a chevron in its header, remembered per app and title.
// Works for tiles drawn later too (MutationObserver). Keyboard: the chevron is a real button; aria-expanded tells screen readers.
import { html, render } from "./view.mjs";
const KEY = "msc.collapsed.v1";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* storage blocked */ } };
const label = (tile, head) => `${location.pathname.split("/")[1] || "app"}|${(head.querySelector(".tile__title, h2, h3")?.textContent || tile.id || tile.getAttribute("aria-label") || "").trim().slice(0, 60)}`;

function enhance(tile) {
  if (tile.dataset.collapsible) return;
  const head = tile.querySelector(":scope > .tile__head");
  if (!head || tile.classList.contains("no-collapse")) return;
  tile.dataset.collapsible = "1";
  const key = label(tile, head), state = load();
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "tile__toggle"; render(html`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`, btn);
  const set = (closed, remember = true) => { tile.classList.toggle("is-collapsed", closed); btn.setAttribute("aria-expanded", String(!closed)); btn.setAttribute("aria-label", (closed ? "Open " : "Close ") + key.split("|")[1]); btn.title = closed ? "Open" : "Close"; if (remember) { const s = load(); if (closed) s[key] = 1; else if (tile.hasAttribute("data-closed")) s[key] = 0; else delete s[key]; save(s); } };   // data-closed: closed until the user opens it; the choice is kept either way
  btn.addEventListener("click", (e) => { e.stopPropagation(); set(!tile.classList.contains("is-collapsed")); });
  head.append(btn);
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
  const key = `${location.pathname.split("/")[1] || "app"}|sec|${sec.dataset.collapse || head.textContent.trim().slice(0, 60)}`;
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
