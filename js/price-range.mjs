// Price range: lowest and highest price, each as a slider AND a number box that follow each other.
// Its own row with fixed columns, so the sliders never move when the numbers change width.
// Slider scale is logarithmic from 1K to 1B; 0 in a box means no limit. bindPriceRange(host, { lo, hi }, onInput, onChange).
import { html } from "./view.mjs";
const MIN = 3, MAX = 9;   // 10^3 .. 10^9 mesos
const toSlider = (m, d) => (!m ? d : Math.max(0, Math.min(100, ((Math.log10(m) - MIN) / (MAX - MIN)) * 100)));
const fromSlider = (v, end) => (end === "lo" ? (v <= 0 ? 0 : Math.round(10 ** (MIN + (v / 100) * (MAX - MIN)))) : v >= 100 ? 0 : Math.round(10 ** (MIN + (v / 100) * (MAX - MIN))));
const nice = (m) => { if (!m) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(m)) - 1); return Math.round(m / p) * p; };

export function priceRangeHtml(id, label = "Price range") {
  const end = (k, l) => `<label class="price-range__end"><span class="field__label">${l}</span><input type="number" min="0" step="1000" data-pr-box="${k}" id="${id}-${k}" placeholder="${k === "lo" ? "any" : "no limit"}" data-no-stepper><input class="range" type="range" min="0" max="100" step="1" data-pr-range="${k}" aria-label="${l}"></label>`;
  return `<div class="price-range" id="${id}" role="group" aria-label="${label}">${end("lo", "Lowest price")}${end("hi", "Highest price")}</div>`;
}

/** The same price range as a lit template (for pages drawn with lit-html); bind it with bindPriceRange after the first render. */
export function priceRangeView(id, label = "Price range") {
  const end = (k, l) => html`<label class="price-range__end"><span class="field__label">${l}</span><input type="number" min="0" step="1000" data-pr-box=${k} id=${`${id}-${k}`} placeholder=${k === "lo" ? "any" : "no limit"} data-no-stepper><input class="range" type="range" min="0" max="100" step="1" data-pr-range=${k} aria-label=${l}></label>`;
  return html`<div class="price-range" id=${id} role="group" aria-label=${label}>${end("lo", "Lowest price")}${end("hi", "Highest price")}</div>`;
}

/** host: the .price-range element. value: { lo, hi } in mesos (0 = open). onInput while dragging, onChange when settled. */
export function bindPriceRange(host, value, onInput, onChange) {
  if (!host) return;
  const v = { lo: value?.lo || 0, hi: value?.hi || 0 };
  const box = (k) => host.querySelector(`[data-pr-box="${k}"]`), rg = (k) => host.querySelector(`[data-pr-range="${k}"]`);
  const paint = () => { for (const k of ["lo", "hi"]) { box(k).value = v[k] || ""; rg(k).value = toSlider(v[k], k === "lo" ? 0 : 100); } };
  const order = () => { if (v.lo && v.hi && v.lo > v.hi) [v.lo, v.hi] = [v.hi, v.lo]; };
  host.addEventListener("input", (e) => {
    const k = e.target.dataset.prRange; if (!k) return;
    v[k] = nice(fromSlider(Number(e.target.value), k)); box(k).value = v[k] || ""; onInput?.({ ...v });
  });
  host.addEventListener("change", (e) => {
    const k = e.target.dataset.prRange || e.target.dataset.prBox; if (!k) return;
    if (e.target.dataset.prBox) v[k] = Math.max(0, Math.round(Number(e.target.value) || 0));
    order(); paint(); onChange?.({ ...v });
  });
  paint();
}
