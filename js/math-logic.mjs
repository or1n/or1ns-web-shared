// A "Math and Logic" panel: the equations and decision rules an app uses, written out, with the live numbers that feed them.
//
//   import { mathLogicHtml } from "/shared/js/math-logic.mjs";
//   host.innerHTML = mathLogicHtml({ intro: "...", sections: [{ title: "Inflation", open: true, items: [{ name: "Daily drift", formula: "r_t = trimmed mean of ln(P_t / P_t-1)", note: "...", live: [["now", "2.0% a day"]] }] }] });
//
// Items: { name, formula (plain text; line breaks kept), note?, live?: [[label, value], ...] }. Everything is escaped. Style: design/math.css.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function mathLogicHtml({ intro = "", sections = [] } = {}) {
  return `<div class="math">${intro ? `<p class="math__intro">${esc(intro)}</p>` : ""}${sections.map((s) => `<details${s.open ? " open" : ""}><summary>${esc(s.title)}</summary><div class="math__body">${(s.items || []).map((i) => `<div class="math__item"><span class="math__name">${esc(i.name)}</span><pre class="math__formula">${esc(i.formula)}</pre>${i.note ? `<p class="math__note">${esc(i.note)}</p>` : ""}${(i.live || []).length ? `<span class="math__live">${i.live.map(([k, v]) => `${esc(k)} <b>${esc(v)}</b>`).join(" · ")}</span>` : ""}</div>`).join("")}</div></details>`).join("")}</div>`;
}

/**
 * Add a "Math and logic" tab to an app without touching its own tab code: a button in the first top-level tab bar and a view section.
 * render() returns the panel's HTML (called again on every open, so live numbers stay current). Other tabs hide this view because they
 * switch every `.view` by its id.
 */
export function addMathTab({ render, label = "Math and logic", icon = "∑" } = {}) {
  if (document.getElementById("view-math")) return;
  let nav = [...document.querySelectorAll("nav.tabs")].find((n) => !n.classList.contains("inpage-tabs")) || document.querySelector("nav.tabs");
  const anyView = document.querySelector(".view"); if (!anyView) return;
  if (!nav) {   // a one-page app (the Sin Builder): make a tab bar with a first tab for the page it already has
    const top = document.querySelector(".topbar"); if (!top) return;
    nav = document.createElement("nav"); nav.className = "tabs"; nav.id = "tabs"; nav.setAttribute("role", "tablist"); nav.setAttribute("aria-label", "Sections");
    const first = document.createElement("button"); first.type = "button"; first.className = "tab is-active"; first.dataset.view = anyView.id.replace(/^view-/, ""); first.setAttribute("role", "tab"); first.setAttribute("aria-selected", "true");
    first.textContent = anyView.getAttribute("aria-label") || "Main"; nav.appendChild(first);
    first.addEventListener("click", () => { document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v === anyView)); nav.querySelectorAll(".tab").forEach((t) => { t.classList.toggle("is-active", t === first); t.setAttribute("aria-selected", String(t === first)); }); });
    (top.querySelector(".topbar__actions") ? top.insertBefore(nav, top.querySelector(".topbar__actions")) : top.appendChild(nav));
  }
  const sec = document.createElement("section"); sec.id = "view-math"; sec.className = "view stack"; sec.setAttribute("aria-label", label);
  anyView.parentElement.appendChild(sec);
  const b = document.createElement("button"); b.type = "button"; b.className = "tab"; b.dataset.view = "math"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", "false"); b.title = label; b.dataset.icon = icon;
  b.innerHTML = `<span class="tab__ico" aria-hidden="true">${icon}</span><span class="tab__text">${esc(label)}</span>`;
  nav.appendChild(b);
  b.addEventListener("click", (e) => {
    e.stopPropagation(); e.preventDefault();
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v === sec));
    document.querySelectorAll("nav.tabs .tab").forEach((t) => { const on = t === b; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", String(on)); });
    sec.innerHTML = `<section class="tile-surface"><header class="tile__head"><div><h2 class="tile__title">${esc(label)}</h2></div></header><div class="tile__body"><p class="muted small">Loading…</p></div></section>`;
    Promise.resolve(render()).then((html) => { const body = sec.querySelector(".tile__body"); if (body) body.innerHTML = html; });
  }, true);
}
