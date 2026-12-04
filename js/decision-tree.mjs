// Decision tree for "if it works do this, if it fails do that" plans, drawn left to right: every card is one decision or one
// ending, a pass goes to the right and up, a fail to the right and down, joined by lines. Also: outcome bars (every way it can
// end), numbered section heads, and KPI blocks, so plans look the same in every app. CSS: design/decision.css.
//
//   decisionTree(node)           node = { n, head, body, tone, prob, ok: { label, node }, bad: { label, node }, ref }
//       tone: "action" | "good" (finished) | "sell" | "bad" (give up / destroyed)
//       ref:  n of an earlier card this one repeats (shown as a small link back instead of drawing the branch again)
//   outcomeList([{ p, title, note, value, tone }])
//   stepHead(n, title, sub)      numbered section head
//   kpiBlock([{ value, label, tone }])
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pc = (p) => (p >= 0.995 ? "100%" : p < 0.0005 ? "<0.1%" : (p * 100).toFixed(p < 0.1 ? 1 : 0).replace(/\.0$/, "") + "%");

function card(n) {
  if (n.ref != null) return `<a class="dt-card dt-card--ref" href="#dt-${esc(n.ref)}" data-ref="${esc(n.ref)}" title="Same situation as card ${esc(n.ref)}">↩ same as <b>${esc(n.ref)}</b>${n.head ? `<small>${esc(n.head)}</small>` : ""}</a>`;
  return `<div class="dt-card dt-card--${esc(n.tone || "action")}" id="dt-${esc(n.n)}"><header class="dt-card__head"><span class="dt-num">${esc(n.n)}</span>${n.prob != null && n.prob < 0.995 ? `<span class="dt-prob" title="How often you get to this card">${pc(n.prob)}</span>` : ""}</header><b class="dt-state">${String(n.head).replace(", ", "<br>")}</b><div class="dt-card__body">${n.body || ""}</div></div>`;
}
function branch(kind, b) {
  if (!b) return "";
  return `<li class="dt-branch dt-branch--${kind}"><span class="dt-edge dt-edge--${kind}">${kind === "ok" ? "✔" : "✘"} ${b.label}</span>${node(b.node)}</li>`;
}
function node(n) {
  const kids = n.ref == null && (n.ok || n.bad) ? `<ul class="dt-branches">${branch("ok", n.ok)}${branch("bad", n.bad)}</ul>` : "";
  return `<div class="dt-node">${card(n)}${kids}</div>`;
}
// Cards are numbered in the order they are drawn (down the page, the pass branch before the fail branch), so the numbers never skip or run backwards.
function renumber(root) {
  const map = new Map(); let c = 0;
  const walk = (n) => { if (!n) return; if (n.ref == null && n.n !== undefined && /^[0-9]+$/.test(String(n.n)) && !map.has(String(n.n))) map.set(String(n.n), ++c); if (n.ref == null) { walk(n.ok && n.ok.node); walk(n.bad && n.bad.node); } };
  walk(root);
  const apply = (n) => { if (!n) return; if (n.ref != null) { const m = map.get(String(n.ref)); if (m) n.ref = m; return; } const m = map.get(String(n.n)); if (m) n.n = m; apply(n.ok && n.ok.node); apply(n.bad && n.bad.node); };
  apply(root);
  return root;
}
export const decisionTree = (root) => `<div class="dt-scroll"><div class="dt" role="tree">${node(renumber(root))}</div></div>`;

export const outcomeList = (rows) => `<ul class="outcomes">${rows.map((r) => `<li class="outcome outcome--${esc(r.tone || "sell")}"><span class="outcome__p">${pc(r.p)}</span><span class="outcome__bar" aria-hidden="true"><i style="width:${Math.max(2, Math.min(100, r.p * 100))}%"></i></span><span class="outcome__what"><b>${r.title}</b>${r.note ? `<small>${r.note}</small>` : ""}</span><span class="outcome__value">${r.value ?? ""}</span></li>`).join("")}</ul>`;

export const stepHead = (n, title, sub = "") => `<header class="step-head"><span class="step-head__n">${esc(n)}</span><div><h3 class="step-head__t">${title}</h3>${sub ? `<p class="step-head__s">${sub}</p>` : ""}</div></header>`;

export const kpiBlock = (items) => `<div class="kpis kpis--block">${items.map((k) => `<div class="kpi${k.tone ? " kpi--" + esc(k.tone) : ""}"><b>${k.value}</b><small>${esc(k.label)}</small></div>`).join("")}</div>`;
