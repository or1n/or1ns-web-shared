// A clean A4 report from data, printed by the browser ("Save as PDF"). Styles: design/ui-report.css (link it in the page).
//   import { printReport } from "/shared/js/report-sheet.mjs";
//   printReport({ file: "month-2026-12", title: "December 2026", subtitle: "Finance", meta: "Made 25-12-2026",
//     stats: [{ label: "Income", value: "€ 10,00", tone: "good" }], callout: "Anna pays Bo € 5,00",
//     sections: [{ title: "By category", full: false, bars: [{ label: "Food", value: 10, text: "€ 10,00" }],
//                  columns: { groups: [{ label: "Dec", values: [10, 5] }], series: ["In", "Out"] },
//                  table: { head: ["Item", "Amount"], rows: [["Bread", "€ 2,00"]], foot: ["Total", "€ 2,00"], num: [1] }, note: "..." }],
//     footer: "..." });
// A section may hold drawing: { label, shapes: [{ kind: "area" | "item", points: [[x, y]], text? }] } (a floor plan, y up).
// Options: calloutFirst puts the callout above the figures; a section with pageBreak: true starts a new page; a table row { group: "Name", value: "€ 2,00" } is a sub-heading that
// stays with the row after it; a cell may be { text, tone: "good"|"bad", sub: "small second line" }. Pages are numbered by the CSS.
// Everything is text: nothing from the data is ever read as HTML.
import { html, svg, nothing, draw, sty } from "./view.mjs";

/** Bar widths in percent against the largest absolute value. Pure. */
export function reportWidths(bars) {
  const max = Math.max(0, ...bars.map((b) => Math.abs(b.value)));
  return bars.map((b) => (max ? Math.round((Math.abs(b.value) / max) * 1000) / 10 : 0));
}

/** Rectangles and labels of a grouped column chart in a `width` x `height` box; the bottom 12 units hold the labels. Pure. */
export function columnLayout(groups, { width = 700, height = 150 } = {}) {
  const max = Math.max(0, ...groups.flatMap((g) => g.values.map((v) => Math.abs(v))));
  const slot = width / Math.max(1, groups.length), plot = height - 12;
  return groups.map((g, i) => {
    const w = Math.min(22, (slot * 0.76) / Math.max(1, g.values.length)), left = i * slot + (slot - w * g.values.length) / 2;
    return {
      label: g.label, x: i * slot + slot / 2,
      rects: g.values.map((v, k) => { const h = max ? (Math.abs(v) / max) * (plot - 4) : 0; return { x: left + k * w, y: plot - h, width: Math.max(0, w - 1), height: h, series: k }; }),
    };
  });
}

const columnsView = ({ groups, series }) => html`<svg class="ui-report__columns" viewBox="0 0 700 150" role="img" aria-label=${series.join(", ")}>
    ${columnLayout(groups).map((g) => svg`${g.rects.map((r) => svg`<rect class=${"s" + r.series} x=${r.x} y=${r.y} width=${r.width} height=${r.height} rx="1.5"></rect>`)}<text x=${g.x} y="148" text-anchor="middle">${g.label}</text>`)}
  </svg><div class="ui-report__legend">${series.map((s) => html`<span><i></i>${s}</span>`)}</div>`;

const barsView = (bars) => { const widths = reportWidths(bars); return bars.map((b, i) => html`<div class="ui-report__bar"><span>${b.label}</span><span class="ui-report__track"><span class="ui-report__fill" ${sty(`width:${widths[i]}%`)}></span></span><b>${b.text}</b></div>`); };

/** Polygons of a top-down drawing ([x, y], y up) placed in a `width` wide box, y down, each with its label point. Pure. */
export function drawingLayout(shapes, { width = 700, pad = 6, maxHeight = 900 } = {}) {
  const all = shapes.flatMap((s) => s.points);
  if (!all.length) return { width, height: 0, shapes: [] };
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const left = Math.min(...xs), top = Math.max(...ys), w = Math.max(...xs) - left || 1, h = top - Math.min(...ys) || 1;
  const k = Math.min((width - 2 * pad) / w, (maxHeight - 2 * pad) / h);
  return {
    width, height: Math.round(h * k + 2 * pad),
    shapes: shapes.map((s) => {
      const pts = s.points.map(([x, y]) => [Math.round(((x - left) * k + pad) * 10) / 10, Math.round(((top - y) * k + pad) * 10) / 10]);
      const mid = [0, 1].map((i) => pts.reduce((a, p) => a + p[i], 0) / pts.length);
      // an area is named along its top edge, so the names of the items in it stay readable
      return { ...s, points: pts.join(" "), at: s.kind === "item" ? mid : [mid[0], Math.min(...pts.map((p) => p[1])) + 14] };
    }),
  };
}

const drawingView = ({ label, shapes }) => { const d = drawingLayout(shapes); return html`<svg class="ui-report__drawing" viewBox="0 0 ${d.width} ${d.height}" role="img" aria-label=${label}>
    ${d.shapes.map((s) => svg`<polygon class=${s.kind === "item" ? "item" : "area"} points=${s.points}></polygon>`)}
    ${d.shapes.filter((s) => s.text).map((s) => svg`<text class=${s.kind === "item" ? "item" : "area"} x=${s.at[0]} y=${s.at[1]} text-anchor="middle">${s.text}</text>`)}
  </svg>`; };

/** A table cell as { text, tone, sub }; plain strings and numbers pass through. Pure. */
export const cellOf = (c) => (c && typeof c === "object" && "text" in c ? c : { text: c });

const cellView = (c, num, tag) => { const { text, tone, sub } = cellOf(c); const cls = [num ? "num" : "", tone ? "is-" + tone : ""].filter(Boolean).join(" "); const body = html`${text}${sub ? html`<small>${sub}</small>` : nothing}`; return tag === "th" ? html`<th class=${cls}>${body}</th>` : html`<td class=${cls}>${body}</td>`; };

const tableView = ({ head, rows, foot, num = [] }) => html`<table class="ui-report__table"><thead><tr>${head.map((h, i) => cellView(h, num.includes(i), "th"))}</tr></thead>
    <tbody>${rows.map((r) => (Array.isArray(r) ? html`<tr>${r.map((c, i) => cellView(c, num.includes(i)))}</tr>`
      : html`<tr class="ui-report__group"><td colspan=${head.length - (r.value ? 1 : 0)}>${r.group}</td>${r.value ? html`<td class="num">${r.value}</td>` : nothing}</tr>`))}</tbody>
    ${foot ? html`<tfoot><tr>${foot.map((c, i) => cellView(c, num.includes(i)))}</tr></tfoot>` : nothing}</table>`;

/** The report as a template (also usable for a preview). */
export function reportView(r) {
  return html`<header class="ui-report__head"><div><h1 class="ui-report__title">${r.title}</h1>${r.subtitle ? html`<p class="ui-report__sub">${r.subtitle}</p>` : nothing}</div><div class="ui-report__meta">${r.meta || ""}</div></header>
    ${r.calloutFirst && r.callout ? html`<div class="ui-report__callout">${r.callout}</div>` : nothing}
    ${r.stats?.length ? html`<div class="ui-report__stats">${r.stats.map((s) => html`<div class=${"ui-report__stat" + (s.tone ? ` ui-report__stat--${s.tone}` : "")}><span>${s.label}</span><b>${s.value}</b></div>`)}</div>` : nothing}
    ${!r.calloutFirst && r.callout ? html`<div class="ui-report__callout">${r.callout}</div>` : nothing}
    <div class="ui-report__grid">${(r.sections || []).map((s) => html`<section class=${"ui-report__section" + (s.full || s.pageBreak ? " ui-report__section--full" : "") + (s.pageBreak ? " ui-report__section--break" : "")}><h2>${s.title}</h2>
      ${s.drawing ? drawingView(s.drawing) : nothing}${s.columns ? columnsView(s.columns) : nothing}${s.bars ? barsView(s.bars) : nothing}${s.table ? tableView(s.table) : nothing}${s.note ? html`<p class="ui-report__note">${s.note}</p>` : nothing}</section>`)}</div>
    ${r.footer ? html`<footer class="ui-report__foot">${r.footer}</footer>` : nothing}`;
}

/** Page margins that hold even when the print window is set to "Margins: None": the head and foot of this table repeat on every sheet. */
export const framed = (content) => html`<table class="ui-report__frame" role="presentation"><thead><tr><td class="ui-report__margin-top"></td></tr></thead>
  <tbody><tr><td class="ui-report__body">${content}</td></tr></tbody><tfoot><tr><td class="ui-report__margin-bottom"></td></tr></tfoot></table>`;

/** Builds the report, opens the print window and tidies up. The page title is the suggested file name of the PDF. */
export function printReport(report, win = window) {
  const doc = win.document, title = doc.title;
  doc.querySelector(".ui-report")?.remove();
  const host = doc.createElement("div");
  host.className = "ui-report";
  host.setAttribute("data-no-translate", "");   // the caller built it in the right language already
  doc.body.append(host);
  draw(framed(reportView(report)), host);
  doc.body.classList.add("is-printing-report");
  if (report.file) doc.title = String(report.file).replace(/[\\/:*?"<>|]+/g, "-");
  win.addEventListener("afterprint", () => { doc.body.classList.remove("is-printing-report"); doc.title = title; host.remove(); }, { once: true });
  win.print();
}
