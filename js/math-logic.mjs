// A "Math and Logic" panel: the equations and decision rules an app uses, written out, with the live numbers that feed them.
//
//   import { mathLogicHtml } from "/shared/js/math-logic.mjs";
//   host.innerHTML = mathLogicHtml({ intro: "...", sections: [{ title: "Inflation", open: true, items: [{ name: "Daily drift", formula: "r_t = trimmed mean of ln(P_t / P_t-1)", note: "...", live: [["now", "2.0% a day"]] }] }] });
//
// Items: { name, formula (plain text; line breaks kept), note?, live?: [[label, value], ...] }. Everything is escaped. Style: design/math.css.
import { html, render as litRender } from "./view.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function mathLogicHtml({ intro = "", sections = [] } = {}) {
  return `<div class="math">${intro ? `<p class="math__intro">${esc(intro)}</p>` : ""}${sections.map((s) => `<details${s.open ? " open" : ""}><summary>${esc(s.title)}</summary><div class="math__body">${(s.items || []).map((i) => `<div class="math__item"><span class="math__name">${esc(i.name)}</span><pre class="math__formula">${esc(i.formula)}</pre>${i.note ? `<p class="math__note">${esc(i.note)}</p>` : ""}${(i.live || []).length ? `<span class="math__live">${i.live.map(([k, v]) => `${esc(k)} <b>${esc(v)}</b>`).join(" · ")}</span>` : ""}</div>`).join("")}</div></details>`).join("")}</div>`;
}

/**
 * Put "Math and logic" at the bottom of an app, under every view (not as a tab): a collapsible panel that draws its content when opened, so live
 * numbers are current. render() returns HTML (or a promise of it). Content comes from the hub (hub/formulas/math/*.mjs), the same for every app and the Wiki.
 */
export function addMathPanel({ render, label = "Math and logic" } = {}) {
  if (document.getElementById("math-panel")) return;
  const main = document.querySelector("main") || document.querySelector(".frame"); if (!main) return;
  const sec = document.createElement("section"); sec.id = "math-panel"; sec.className = "tile-surface math-panel";
  litRender(html`<details><summary class="tile__title">${label} <span class="muted small">the equations and rules behind every number here, with live values</span></summary><div class="math-panel__body"><p class="muted small">Loading…</p></div></details>`, sec);
  // in an app with arrangeable blocks the panel is one of them, so it can be moved like the rest
  (main.querySelector(".bento-grid") || main).appendChild(sec);
  const d = sec.querySelector("details"), body = sec.querySelector(".math-panel__body");
  const draw = () => Promise.resolve(render()).then((html) => { body.innerHTML = html; }).catch((e) => { body.innerHTML = `<p class="empty">Could not load: ${esc(e.message)}</p>`; });
  d.addEventListener("toggle", () => { if (d.open) draw(); });
}
export const addMathTab = addMathPanel;   // old name
