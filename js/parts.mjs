// Small page parts as lit-html templates: the same markup and classes as bento.mjs tile() and chip(), for pages drawn with lit.
// Text is always text (never parsed as HTML); pass a lit template where a part needs markup.
//   import { tileView, badge } from "/shared/js/parts.mjs";
import { html, nothing } from "./view.mjs";

/** A bento tile: title, body (template or text), optional sub line, id, extra class and header tools. */
/** @param {any} title @param {any} body @param {{ sub?: any, id?: any, cls?: string, tools?: any }} [o] */
export const tileView = (title, body, { sub = nothing, id = nothing, cls = "", tools = nothing } = {}) => html`
  <section class=${`tile-surface ${cls}`} id=${id}>
    <header class="tile__head"><div><h2 class="tile__title">${title}</h2>${sub === nothing || sub === "" ? nothing : html`<p class="tile__sub">${sub}</p>`}</div>${tools === nothing || tools === "" ? nothing : html`<div class="cluster">${tools}</div>`}</header>
    <div class="tile__body">${body}</div>
  </section>`;

/** A small status badge; tone = good | info | warn | bad | muted. */
export const badge = (text, tone = "") => html`<span class=${`badge badge--${tone || "muted"}`}>${text}</span>`;

/** Where a number comes from (workbook, site data, unverified…) as a badge: the lit form of bento.mjs statusChip(). */
export const statusBadge = (status) => badge(status, status === "workbook" || status === "site data" ? "good" : status === "unverified" || status === "inferred" ? "warn" : status === "assumption" ? "info" : "muted");
