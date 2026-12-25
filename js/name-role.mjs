// A person or thing with a role: the picture, the name in bold and the role under it in quiet small print (NPC + "Armor Seller").
//   nameRole({ name, role, icon }, { size })   -> lit template
// options: size = picture size in pixels (default 32; 16 to 96). No picture is drawn when `icon` is empty; no role line when `role` is empty.
import { html, nothing } from "./view.mjs";
import { itemIcon } from "./item-icon.mjs";

export const nameRoleSize = (v) => Math.max(16, Math.min(96, Math.trunc(Number(v)) || 32));

/** @param {{ name?: string | null, role?: string | null, icon?: string | null }} o @param {{ size?: number }} [opts] */
export function nameRole({ name, role, icon }, opts = {}) {
  const size = nameRoleSize(opts.size);
  return html`<span class="ui-name-role">${icon ? itemIcon({ icon, name }, { size }) : nothing}<span class="ui-name-role__text"><b class="ui-name-role__name">${name || "Unknown"}</b>${role ? html`<span class="ui-name-role__role">${role}</span>` : nothing}</span></span>`;
}
