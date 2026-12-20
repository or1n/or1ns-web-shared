// Feedback for tables that scroll inside themselves (design/forms.css makes every .table-wrap scroll after about 20 rows):
//   - a small bar on the top and bottom edge says there is more that way (click it to move a page), and fades when you are at that end
//   - reaching the end with the wheel gives a short bump, so you know you hit the end and the page does not scroll on by itself
//   - a one-line "rows 1 to 20 of 340" counter in the bar
// Started by shell.mjs for every app; new tables (an app redraws its views) are picked up. No options needed.
import { html, render } from "./view.mjs";
const BUMP_MS = 260;

// Column widths only grow while you stay on the page: a redraw with shorter text (a different stat, a different item) never makes the columns jump back and forth.
const WIDTHS = new Map();
function steady(wrap) {
  const table = wrap.querySelector("table"); if (!table || table.dataset.steady === "x") return;
  const ths = [...table.querySelectorAll("thead th")]; if (!ths.length) return;
  const key = location.pathname + "|" + ths.map((t) => t.textContent.trim()).join("|");
  const seen = WIDTHS.get(key) || [];
  ths.forEach((t, i) => { const w = Math.ceil(t.getBoundingClientRect().width); seen[i] = Math.max(seen[i] || 0, w); t.style.minWidth = seen[i] + "px"; });
  WIDTHS.set(key, seen);
}

function setup(wrap) {
  if (wrap.dataset.ts) return; wrap.dataset.ts = "1";
  const frame = document.createElement("div"); frame.className = "table-frame";
  wrap.before(frame);
  // one menu per table (was two bars): the button says which rows you see and opens Top, Up, Down, Bottom
  const menu = document.createElement("details"); menu.className = "tw-menu";
  render(html`<summary class="tw-hint" aria-label="Scroll this table"></summary><div class="tw-menu__list" role="menu"><button type="button" data-go="top" role="menuitem">Top of the table</button><button type="button" data-go="up" role="menuitem">One page up</button><button type="button" data-go="down" role="menuitem">One page down</button><button type="button" data-go="bottom" role="menuitem">Bottom of the table</button></div>`, menu);
  const up = menu.querySelector("summary");   // one control; the update below writes its label
  frame.append(wrap, menu);   // the menu sits below the table, never over the data
  const rows = () => wrap.querySelectorAll("tbody tr");
  const update = () => {
    steady(wrap);
    const can = wrap.scrollHeight > wrap.clientHeight + 4, top = wrap.scrollTop <= 1, bottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 2;
    frame.classList.toggle("is-scrollable", can); frame.classList.toggle("at-top", top); frame.classList.toggle("at-bottom", bottom);
    menu.hidden = !can;
    // a box that can scroll must be reachable by keyboard (WCAG 2.1.1): focusable region with a name, as soon as it overflows at all
    if (wrap.scrollHeight > wrap.clientHeight || wrap.scrollWidth > wrap.clientWidth) { wrap.tabIndex = 0; wrap.setAttribute("role", "region"); if (!wrap.hasAttribute("aria-label")) wrap.setAttribute("aria-label", "Table, scrollable"); }
    if (!can) return;
    const r = rows(), total = r.length; let first = 0, last = 0;
    if (total) { const t0 = wrap.getBoundingClientRect().top, b0 = wrap.getBoundingClientRect().bottom; const head = wrap.querySelector("thead")?.getBoundingClientRect().height || 0; r.forEach((tr, i) => { const q = tr.getBoundingClientRect(); if (q.bottom > t0 + head + 2 && q.top < b0 - 2) { if (!first) first = i + 1; last = i + 1; } }); }
    up.classList.toggle("is-end", top && bottom);
    up.textContent = (total && last ? `Rows ${first} to ${last} of ${total}` : "Rows") + (top ? " · at the top" : bottom ? " · at the bottom" : "") + " ▾";
  };
  wrap.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(wrap);
  new MutationObserver(update).observe(wrap, { childList: true, subtree: true });
  menu.addEventListener("click", (e) => {
    const b = /** @type {Element} */ (e.target).closest("[data-go]"); if (!b) return; menu.open = false;
    const go = { top: () => wrap.scrollTo({ top: 0, behavior: "smooth" }), bottom: () => wrap.scrollTo({ top: wrap.scrollHeight, behavior: "smooth" }), up: () => wrap.scrollBy({ top: -wrap.clientHeight * 0.8, behavior: "smooth" }), down: () => wrap.scrollBy({ top: wrap.clientHeight * 0.8, behavior: "smooth" }) }[/** @type {HTMLElement} */ (b).dataset.go];
    go && go();
  });
  // at an end the wheel does not move the page on; it bumps
  wrap.addEventListener("wheel", (e) => {
    const can = wrap.scrollHeight > wrap.clientHeight + 4; if (!can) return;
    const top = wrap.scrollTop <= 0 && e.deltaY < 0, bottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 1 && e.deltaY > 0;
    if (top || bottom) { frame.classList.add(top ? "bump-top" : "bump-bottom"); setTimeout(() => frame.classList.remove("bump-top", "bump-bottom"), BUMP_MS); }
  }, { passive: true });
  requestAnimationFrame(update);
}

export function initTableScroll(root = document.body) {
  const scan = () => root.querySelectorAll(".table-wrap:not([data-ts])").forEach(setup);
  scan();
  /** @type {ReturnType<typeof setTimeout> | 0} */
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 120); }).observe(root, { childList: true, subtree: true });
}
