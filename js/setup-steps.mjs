// A first-run checklist (.ui-steps): numbered steps, ticked when done, the next one marked; it is gone when every step is done.
import { html, nothing } from "./view.mjs";
import { nextStep } from "./preview-sample.mjs";

/** @param {{ label: string, hint: string, done: boolean, href?: string }[]} steps @param {{ title?: string }} [o] */
export function setupSteps(steps, { title = "Get started" } = {}) {
  const next = nextStep(steps);
  if (next < 0) return nothing;
  return html`<nav class="ui-steps" aria-label=${title}><h2>${title}</h2><ol>${steps.map((s, i) => html`
    <li data-state=${s.done ? "done" : i === next ? "next" : "todo"} aria-current=${i === next ? "step" : nothing}>
      ${s.href ? html`<a href=${s.href}>${s.label}</a>` : html`<b>${s.label}</b>`}<span>${s.done ? "Done" : s.hint}</span></li>`)}</ol></nav>`;
}
