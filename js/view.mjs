// The one way to draw HTML in every app: lit-html templates (shared/vendor/lit-html, see scripts/vendor-update.mjs).
//   import { html, render, repeat } from "/shared/js/view.mjs";
//   render(html`<p class=${cls}>${name}</p><button @click=${save}>Save</button>`, host);
// Why: every value in ${...} is put in as text or as a property, never parsed as HTML, so a name like <img onerror=...> stays text
// (no injection, no esc() to forget). Drawing again only changes what changed, so focus, the cursor and scroll stay where they are.
// Events use @click=${fn} (no inline handlers, fine under the strict script policy); properties use .value=${v}; booleans ?hidden=${b}.
// There is deliberately no unsafeHTML here. Trusted markup that the app itself made (an SVG icon constant) goes in with svgIcon().
import "./no-dom.mjs";   // first, so node:test can import screens
export { html, svg, render, nothing, noChange } from "../vendor/lit-html/lit-html.js";
export { repeat } from "../vendor/lit-html/directives/repeat.js";
export { classMap } from "../vendor/lit-html/directives/class-map.js";
export { styleMap } from "../vendor/lit-html/directives/style-map.js";
export { live } from "../vendor/lit-html/directives/live.js";
export { ref, createRef } from "../vendor/lit-html/directives/ref.js";
export { asyncAppend } from "../vendor/lit-html/directives/async-append.js";
import { render as litRender } from "../vendor/lit-html/lit-html.js";

/**
 * render() for a host that older code may have filled another way: the first time, whatever is in the host is cleared,
 * after that lit-html updates only what changed. Use this while a screen moves over from innerHTML.
 * @param {unknown} template @param {HTMLElement | DocumentFragment} host
 */
export function draw(template, host) {
  if (!(/** @type {any} */ (host))._$litPart$) host.replaceChildren();
  litRender(template, host);
}

/**
 * Draw a screen from scratch: every element is new (as innerHTML did), so listeners set on the old elements go with them.
 * Use it for a whole view that sets its own listeners each time it opens; use draw() for parts that redraw often (a table on sort).
 * @param {unknown} template @param {HTMLElement | DocumentFragment} host
 */
export function fresh(template, host) {
  host.replaceChildren();
  (/** @type {any} */ (host))._$litPart$ = undefined;
  litRender(template, host);
}
