// A colour choice clicked through as swatches, plus the browser's colour picker for any other colour. A swatch with value "" means "no own
// colour" (the style's default). Looks: ui-swatches in shared/design. lit-html.
import { html, ref } from "./view.mjs";

const HEX = /^#[0-9a-f]{6}$/i;
/** True when value is a colour of its own: not one of the listed swatches. */
export const isOwnColour = (swatches, value) => HEX.test(value ?? "") && !swatches.some(([v]) => v.toLowerCase() === value.toLowerCase());

/** @param {{ label: string, value: string, swatches: [string, string][], onChange: (v: string) => void, ownLabel?: string }} o swatches = [colour or "", name] */
export function swatchField({ label, value, swatches, onChange, ownLabel = "Any other colour" }) {
  const own = isOwnColour(swatches, value);
  return html`<div class="ui-segfield"><span class="ui-segfield__label">${label}</span>
    <div class="ui-swatches" role="group" aria-label=${label}>${swatches.map(([v, name]) => html`<button type="button" class=${v ? "ui-swatch" : "ui-swatch ui-swatch--none"} ${ref((el) => { if (v) /** @type {HTMLElement | undefined} */ (el)?.style.setProperty("--swatch", v); })}
      title=${name} aria-label=${name} aria-pressed=${String(v.toLowerCase() === String(value).toLowerCase())} @click=${() => onChange(v)}></button>`)}
      <input type="color" class="ui-swatch ui-swatch--own" title=${ownLabel} aria-label=${`${label}: ${ownLabel}`} data-on=${String(own)} .value=${HEX.test(value) ? value : "#ffffff"} @change=${(e) => onChange(e.target.value)}></div></div>`;
}
