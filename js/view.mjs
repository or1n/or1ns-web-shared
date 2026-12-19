// The one way to draw HTML in every app: lit-html templates (shared/vendor/lit-html, see scripts/vendor-update.mjs).
//   import { html, render, repeat } from "/shared/js/view.mjs";
//   render(html`<p class=${cls}>${name}</p><button @click=${save}>Save</button>`, host);
// Why: every value in ${...} is put in as text or as a property, never parsed as HTML, so a name like <img onerror=...> stays text
// (no injection, no esc() to forget). Drawing again only changes what changed, so focus, the cursor and scroll stay where they are.
// Events use @click=${fn} (no inline handlers, fine under the strict script policy); properties use .value=${v}; booleans ?hidden=${b}.
// There is deliberately no unsafeHTML here. Trusted markup that the app itself made (an SVG icon constant) goes in with svgIcon().
import "./no-dom.mjs";   // first, so node:test can import screens
export { html, svg, render, nothing, noChange } from "../vendor/lit-html/lit-html.js";
import { noChange } from "../vendor/lit-html/lit-html.js";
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

// Inline styles, the CSP way. The page policy has no style-src 'unsafe-inline', so a style="..." attribute that the parser reads
// from markup (or lit-html sets with setAttribute) is refused. sty() sets the same text through the CSSOM (element.style.cssText),
// which the policy allows. Put it on the element: <div ${sty("width:5px")}>, <i ${sty(`width:${pct}%`)}>. Custom properties work too.
// Prefer a class for anything fixed; use sty() for values that come from data.
import { Directive, directive, PartType } from "../vendor/lit-html/directive.js";
class StyleText extends Directive {
  /** @type {string | undefined} */ #last;
  /** @param {any} info */
  constructor(info) {
    super(info);
    if (info.type !== PartType.ELEMENT) throw new Error("sty() goes on an element, like <div ${sty('width:5px')}>");
  }
  /** @param {unknown} _css */ render(_css) { return noChange; }
  /** @param {any} part @param {[unknown]} args */
  update(part, [css]) {
    const text = css == null || css === false || typeof css === "symbol" ? "" : String(css);
    if (text !== this.#last) { this.#last = text; part.element.style.cssText = text; }
    return noChange;
  }
}
/** Sets an element's inline style through the CSSOM (allowed by the CSP). @type {(css: unknown) => unknown} */
export const sty = directive(StyleText);
