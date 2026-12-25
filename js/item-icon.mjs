// E6: the one item/skill icon every app draws. Pictures come only from the hub's own game extract through /api/icon (never another site).
//   iconSrc(raw)                the address on the hub for a stored picture address (meowdb / maplestory.io / cozy link, /api/icons/.., /data/..), or null
//   itemIcon(item, options?)    lit template: the picture, or a "?" placeholder when there is none or it fails to load
// item: { icon_url?, icon?, name?, id?, cash? }.  options:
//   size      pixels, square (default 32)           frame   true = the game's slot frame (.ms-slot)      grade  1..4 tints the frame edge (cash items default 2)
//   alt       text for screen readers (default "": the name is shown next to it); title shows the name on hover
//   eager     true loads at once (the first screen); default lazy       href  wraps it in a link (an item page address)       cls  extra classes
import { html, nothing, sty } from "./view.mjs";
import { hubUrl } from "./hub.mjs";

const OWN = /^(?:https?:\/\/(?:www\.)?(?:meowdb\.com|cdn\.meowdb\.com|maplestory\.io)\/|\/(?:api\/icons?[/?]|data\/(?:icons|sprites)\/))/;

const APP_FILE = /^assets\/[\w .()\/-]+\.(?:png|gif|webp|jpg|svg)$/i;

/** @param {unknown} raw @returns {string | null} */
export function iconSrc(raw) {
  const s = String(raw ?? "").trim();
  if (!s || s.startsWith("data:") || s.startsWith("javascript:")) return null;
  if (/^\/api\/icon\?/.test(s)) return hubUrl(s);
  const own = hubUrl("/");
  if (own && /^https?:/.test(own) && s.startsWith(own)) return s;   // already an address on the hub
  if (/^https?:\/\//.test(s) && !OWN.test(s)) return null;
  if (/^https?:\/\//.test(s)) return hubUrl("/api/icon?src=" + encodeURIComponent(s));
  if (s.startsWith("/") && !s.startsWith("//")) return hubUrl(s);
  if (APP_FILE.test(s) && !s.includes("..")) return s;   // a picture the app keeps in its own assets folder
  return null;
}

/** @param {{ icon_url?: unknown, icon?: unknown } | null | undefined} item */
export const iconOf = (item) => iconSrc(item?.icon_url ?? item?.icon);

const missing = (size, cls, name) => html`<span class=${"item-icon item-icon--empty " + cls} ${sty(`--icon-size:${size}px`)} role="img" aria-label="No icon" title=${name ? name + ": no icon in the game files" : "No icon"}>?</span>`;

/** Shows the picture again and takes its placeholder away. @param {HTMLImageElement} img */
export function unmark(img) {
  if (img.nextElementSibling?.hasAttribute("data-icon-failed")) img.nextElementSibling.remove();
  img.hidden = false;
}

/** @param {{ icon_url?: unknown, icon?: unknown, name?: string | null, cash?: boolean } | null | undefined} item
 *  @param {{ size?: number, frame?: boolean, grade?: number, alt?: string, eager?: boolean, href?: string, cls?: string }} [o] */
export function itemIcon(item, o = {}) {
  const size = Math.max(12, Math.min(256, Math.trunc(Number(o.size)) || 32)), cls = o.cls ? " " + o.cls : "";
  const src = iconOf(item), name = item?.name || "";
  const grade = o.grade ?? (item?.cash && o.frame ? 2 : undefined);
  // The picture stays in the page (lit owns it, and reuses it for the next row): a failed one is hidden behind a placeholder, and a later good load undoes that.
  const onError = (/** @type {Event} */ e) => {
    const img = /** @type {HTMLImageElement} */ (e.currentTarget); unmark(img);
    const ph = document.createElement("span");
    ph.className = "item-icon item-icon--empty" + cls; ph.textContent = "?"; ph.setAttribute("role", "img"); ph.setAttribute("aria-label", "No icon"); ph.setAttribute("data-icon-failed", "");
    ph.style.setProperty("--icon-size", size + "px"); ph.title = name ? name + ": picture not available" : "Picture not available";
    img.hidden = true; img.after(ph);
  };
  const pic = src
    ? html`<img class=${"item-icon" + cls} src=${src} alt=${o.alt ?? ""} title=${name || nothing} width=${size} height=${size} ${sty(`--icon-size:${size}px`)} loading=${o.eager ? "eager" : "lazy"} decoding="async" @error=${onError} @load=${(/** @type {Event} */ e) => unmark(/** @type {HTMLImageElement} */ (e.currentTarget))}>`
    : missing(size, cls, name);
  const framed = o.frame || grade ? html`<span class="ms-slot item-ic" ${sty(`--ms-slot:${size + 4}px`)} data-grade=${grade ?? nothing}>${pic}</span>` : pic;
  return o.href ? html`<a class="item-ic-link" href=${o.href} tabindex="-1" aria-hidden="true">${framed}</a>` : framed;
}
