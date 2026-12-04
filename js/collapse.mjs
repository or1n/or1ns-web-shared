// Every tile (a .tile-surface with a .tile__head) can be closed and opened: a chevron in its header, remembered per app and title.
// Works for tiles drawn later too (MutationObserver). Keyboard: the chevron is a real button; aria-expanded tells screen readers.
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
  btn.type = "button"; btn.className = "tile__toggle"; btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const set = (closed, remember = true) => { tile.classList.toggle("is-collapsed", closed); btn.setAttribute("aria-expanded", String(!closed)); btn.setAttribute("aria-label", (closed ? "Open " : "Close ") + key.split("|")[1]); btn.title = closed ? "Open" : "Close"; if (remember) { const s = load(); if (closed) s[key] = 1; else delete s[key]; save(s); } };
  btn.addEventListener("click", (e) => { e.stopPropagation(); set(!tile.classList.contains("is-collapsed")); });
  head.append(btn);
  set(!!state[key], false);
}

export function enableCollapse(root = document) {
  const run = () => root.querySelectorAll(".tile-surface").forEach(enhance);
  run();
  let t = 0;
  new MutationObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(run); }).observe(root.body || root, { childList: true, subtree: true });
}
