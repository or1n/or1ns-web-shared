// Feedback for tables that scroll inside themselves (design/forms.css makes every .table-wrap scroll after about 20 rows):
//   - a small bar on the top and bottom edge says there is more that way (click it to move a page), and fades when you are at that end
//   - reaching the end with the wheel gives a short bump, so you know you hit the end and the page does not scroll on by itself
//   - a one-line "rows 1 to 20 of 340" counter in the bar
// Started by shell.mjs for every app; new tables (an app redraws its views) are picked up. No options needed.
import { html, render } from "./view.mjs";
const BUMP_MS = 260;

/** The first and last index of rows showing between `top` and `bottom`; `box(i)` must grow with i. [-1, -1] when none shows. */
export function visibleSpan(count, box, top, bottom) {
  const first = (test) => { let lo = 0, hi = count; while (lo < hi) { const m = (lo + hi) >> 1; if (test(box(m))) hi = m; else lo = m + 1; } return lo; };
  const a = first((r) => r.bottom > top), b = first((r) => r.top >= bottom) - 1;
  return a <= b ? [a, b] : [-1, -1];
}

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
  render(html`<summary class="tw-hint" title="Scroll this table"></summary><div class="tw-menu__list" role="menu"><button type="button" data-go="top" role="menuitem">Top of the table</button><button type="button" data-go="up" role="menuitem">One page up</button><button type="button" data-go="down" role="menuitem">One page down</button><button type="button" data-go="bottom" role="menuitem">Bottom of the table</button></div>`, menu);
  const up = menu.querySelector("summary");   // one control; the update below writes its label
  frame.append(wrap, menu);   // the menu sits below the table, never over the data
  const measure = () => {
    const can = wrap.scrollHeight > wrap.clientHeight + 4, top = wrap.scrollTop <= 1, bottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 2;
    frame.classList.toggle("is-scrollable", can); frame.classList.toggle("at-top", top); frame.classList.toggle("at-bottom", bottom);
    menu.hidden = !can;
    // a box that can scroll must be reachable by keyboard (WCAG 2.1.1): focusable region with a name, as soon as it overflows at all
    if (wrap.scrollHeight > wrap.clientHeight || wrap.scrollWidth > wrap.clientWidth) { wrap.tabIndex = 0; wrap.setAttribute("role", "region"); if (!wrap.hasAttribute("aria-label")) wrap.setAttribute("aria-label", "Table, scrollable"); }
    if (!can) return;
    const r = wrap.querySelectorAll("tbody tr:not(.tt-pad)"), counted = Number(wrap.dataset.count); let total = r.length, first = 0, last = 0;   // a windowed table holds only some rows
    if (total) {
      const b = wrap.getBoundingClientRect(), head = wrap.querySelector("thead")?.getBoundingClientRect().height || 0;
      const [a, z] = visibleSpan(r.length, (k) => r[k].getBoundingClientRect(), b.top + head + 2, b.bottom - 2);
      const number = (k) => (counted ? Number(/** @type {HTMLElement} */ (r[k]).dataset.i) + 1 : k + 1);
      if (a >= 0) { first = number(a); last = number(z); }
      if (counted) total = counted;
    }
    up.classList.toggle("is-end", top && bottom);
    const nl = !!document.documentElement.lang?.startsWith("nl");
    const rows = nl ? (total && last ? `Rijen ${first} t/m ${last} van ${total}` : "Rijen") : total && last ? `Rows ${first} to ${last} of ${total}` : "Rows";
    up.textContent = rows + (top ? (nl ? " · bovenaan" : " · at the top") : bottom ? (nl ? " · onderaan" : " · at the bottom") : "") + " ▾";
  };
  let frameAsked = 0, widths = false;
  /** at most one measure per frame; column widths are only looked at again when the table itself changed */
  const update = (changed) => { widths ||= changed; if (!frameAsked) frameAsked = requestAnimationFrame(() => { frameAsked = 0; if (widths) steady(wrap); widths = false; measure(); }); };
  wrap.addEventListener("scroll", () => update(false), { passive: true });
  new ResizeObserver(() => update(true)).observe(wrap);
  new MutationObserver(() => update(true)).observe(wrap, { childList: true, subtree: true });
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
  update(true);
}

export function initTableScroll(root = document.body) {
  const scan = () => root.querySelectorAll(".table-wrap:not([data-ts])").forEach(setup);
  scan();
  /** @type {ReturnType<typeof setTimeout> | 0} */
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 120); }).observe(root, { childList: true, subtree: true });
}
