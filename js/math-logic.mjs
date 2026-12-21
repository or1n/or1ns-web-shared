// A "Math and Logic" panel: the equations and decision rules an app uses, written out, with the live numbers that feed them.
//
//   import { mathLogicHtml } from "/shared/js/math-logic.mjs";
//   render(mathLogicHtml({ intro: "...", sections: [{ title: "Inflation", open: true, items: [{ name: "Daily drift", formula: "r_t = trimmed mean of ln(P_t / P_t-1)", note: "...", live: [["now", "2.0% a day"]] }] }] }), host);   // a lit-html template
//
// Items: { name, formula (plain text; line breaks kept), note?, live?: [[label, value], ...] }. Every value goes in as text (lit-html). Style: design/math.css.
import { html, nothing, render as litRender } from "./view.mjs";
import { hub } from "./hub.mjs";

export function mathLogicHtml({ intro = "", sections = [] } = {}) {
  const item = (i) => html`<div class="math__item"><span class="math__name">${i.name}</span><pre class="math__formula">${i.formula}</pre>${i.note ? html`<p class="math__note">${i.note}</p>` : nothing}${(i.live || []).length ? html`<span class="math__live">${i.live.map(([k, v], n) => html`${n ? " · " : ""}${k} <b>${v}</b>`)}</span>` : nothing}</div>`;
  return html`<div class="math">${intro ? html`<p class="math__intro">${intro}</p>` : nothing}${sections.map((s) => html`<details ?open=${!!s.open}><summary>${s.title}</summary><div class="math__body">${(s.items || []).map(item)}</div></details>`)}</div>`;
}
export const mathLogicView = mathLogicHtml;

/** One panel of the hub, computed on the server (GET /api/math-panel/:id: compass, lab, sin, nx, potions), as a lit template. */
export const mathPanelView = async (id) => mathLogicHtml(await hub("/api/math-panel/" + encodeURIComponent(id), { ttl: 0 }));

/**
 * Put "Math and logic" at the bottom of an app, under every view (not as a tab): a collapsible panel that draws its content when opened, so live
 * numbers are current. render() returns a lit template from mathLogicHtml (or a promise of it). Content comes from the hub (/api/math-panel/:id, built from hub/formulas/math/*.mjs), the same for every app and the Wiki.
 * @param {{ render?: () => unknown, label?: string }} [o]
 */
export function addMathPanel({ render, label = "Math and logic" } = {}) {
  if (document.getElementById("math-panel")) return;
  const main = document.querySelector("main") || document.querySelector(".frame"); if (!main) return;
  const sec = document.createElement("section"); sec.id = "math-panel"; sec.className = "tile-surface math-panel";
  // the shared section: header with title, the subtitle on the next row, the open/close chevron on the right (collapse.mjs); closed until opened, drawn on first open
  sec.setAttribute("data-closed", "");
  litRender(html`<header class="tile__head"><div><h2 class="tile__title">${label}</h2><p class="tile__sub">the equations and rules behind every number here, with live values</p></div></header><div class="tile__body math-panel__body"><p class="muted small">Loading…</p></div>`, sec);
  // in an app with arrangeable blocks the panel is one of them, so it can be moved like the rest
  (main.querySelector(".bento-grid") || main).appendChild(sec);
  const body = /** @type {HTMLElement} */ (sec.querySelector(".math-panel__body"));
  let drawn = false;
  // each draw goes into a fresh box (the "Loading…" line is replaced, never left behind); a failed draw is tried again the next time the section opens
  const show = (view) => { const box = document.createElement("div"); body.replaceChildren(box); litRender(view, box); };
  const draw = () => Promise.resolve(render()).then(show).catch((e) => { drawn = false; show(html`<p class="empty">Could not load: ${e.message}. Close and open this section to try again.</p>`); });
  const open = () => { if (!drawn && sec.dataset.collapsible && !sec.classList.contains("is-collapsed")) { drawn = true; draw(); } };   // only once collapse.mjs has set the section up (it closes it first)
  new MutationObserver(open).observe(sec, { attributes: true, attributeFilter: ["class", "data-collapsible"] });   // collapse.mjs flips is-collapsed on open and close
  requestAnimationFrame(open);
}
export const addMathTab = addMathPanel;   // old name
