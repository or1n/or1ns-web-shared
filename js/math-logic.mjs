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
