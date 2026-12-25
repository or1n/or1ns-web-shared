// The line that names where a shown figure came from, with a link. Sources whose terms require it (MesoWatch's API) use the fixed text here.
//   sourceCredit(MESOWATCH_CREDIT)   sourceCredit({ name: "OSMS Data Explorer", url }, " CC BY 4.0")
import { html, nothing } from "./view.mjs";

export const MESOWATCH_CREDIT = Object.freeze({ name: "MesoWatch, 4-hour delayed", url: "https://meso.watch/" });

/** Only https addresses are linked; anything else is shown as text. @param {string | null | undefined} url */
export const creditHref = (url) => (/^https:\/\/[^\s"<>]+$/i.test(String(url ?? "")) ? String(url) : null);

/** @param {{ name: string, url?: string | null }} source @param {unknown} [after] text behind the link */
export function sourceCredit(source, after = nothing) {
  const href = creditHref(source.url);
  return html`<small class="muted">${href ? html`<a href=${href} target="_blank" rel="noopener">${source.name}</a>` : source.name}${after}</small>`;
}
