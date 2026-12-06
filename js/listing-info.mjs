// Where to find a listing: how long ago, channel, room, map, who sells it and the shop name. One format for every app.
import { esc, ago } from "./bento.mjs";
export const whereText = (l = {}) => [l.channel != null ? "Ch " + l.channel : null, l.room != null ? "Room " + l.room : null, /^free market\s*<\d+>$/i.test(String(l.map_name || "").trim()) ? null : l.map_name].filter(Boolean).join(" · ");
/** Three short lines (time, place, seller and shop); empty when nothing is known. */
export function listingInfo(l, { price = true } = {}) {
  if (!l) return "";
  return `<div class="listing-info">${price && l.price != null ? `<b class="listing-info__price">${esc(Number(l.price).toLocaleString("en-US"))}</b> ` : ""}<span>🕒 ${l.listed_at ? "listed " + esc(ago(l.listed_at)) : "listing time unknown"}</span><span>📍 ${esc(whereText(l) || "place unknown")}</span><span>👤 ${l.shop ? esc(l.shop) : "seller unknown"}${l.shop_title ? ` · 🏪 “${esc(l.shop_title)}”` : ""}</span></div>`;
}
