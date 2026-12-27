// Quick add: one text box where Enter adds a thing and keeps the cursor there, so a whole shelf is typed in one go.
// A count can be typed with it: "3x batteries", "batteries x3" or "3 batteries".
import { html } from "./view.mjs";

/** @returns {{ name: string, qty: number } | null} */
export function parseQuickAdd(text) {
  let name = String(text ?? "").trim(), qty = 1;
  const m = /^(\d{1,4})\s*[x×]?\s+(.+)$/i.exec(name) ?? null, back = /^(.+?)\s+[x×]\s*(\d{1,4})$/i.exec(name);
  if (back) [name, qty] = [back[1], Number(back[2])];
  else if (m) [qty, name] = [Number(m[1]), m[2]];
  return name && qty >= 1 ? { name, qty } : null;
}

/** @param {{ label: string, button: string, hint?: string, onAdd: (thing: { name: string, qty: number }) => Promise<unknown> | unknown }} o */
export function quickAdd({ label, button, hint = "", onAdd }) {
  const submit = async (e) => {
    e.preventDefault();
    const input = e.target.querySelector("input"), thing = parseQuickAdd(input.value);
    if (!thing) return input.focus();
    // the text is only cleared when the thing was saved
    if ((await onAdd(thing)) !== false) input.value = "";
    input.focus();
  };
  return html`<form class="cluster no-print" @submit=${submit}><input class="input grow" type="text" maxlength="80" autocomplete="off" aria-label=${label} placeholder=${label} title=${hint}><button class="btn btn--sm" type="submit">${button}</button></form>`;
}
