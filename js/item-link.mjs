// D6: the link from any app's item name to the hub's item page (/wiki/item.html). One part, options not copies.
//   itemHref({ id?, name? })        the address; an id wins, else the name is looked up by the page (exact, case-insensitive)
//   itemLink(item, text?)           an <a class="item-link"> with the item's name (or `text`); opens in the same tab
import { html } from "./view.mjs";
import { hubUrl } from "./hub.mjs";

/** @param {{ id?: number | string | null, name?: string | null }} item @returns {string} */
export function itemHref(item) {
  const id = Number(item?.id);
  return hubUrl("/wiki/item.html?" + (Number.isSafeInteger(id) && id > 0 ? "id=" + id : "name=" + encodeURIComponent(String(item?.name ?? ""))));
}

/** @param {{ id?: number | string | null, name?: string | null }} item @param {unknown} [text] */
export const itemLink = (item, text = item?.name) => html`<a class="item-link" href=${itemHref(item)} title="Open the item page: stats, drop sources, price history, deals">${text}</a>`;
