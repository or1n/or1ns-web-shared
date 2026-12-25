// One formula as a card body: inputs you can change, the live result, the expression, variables, constants, conditions, the worked example and the
// state of the evidence. It computes nothing: the page passes the result its server worked out.
//   formulaCard({ formula, values, result, error, busy, options, idPrefix })   inputs carry data-formula / data-path for one delegated listener
import { html, live, nothing } from "./view.mjs";

/** Every leaf of an input object as [path, value]; arrays by index ("hits.0"). @param {any} value @param {string} [prefix] @returns {Array<[string, any]>} */
export function leaves(value, prefix = "") {
  if (value === null || typeof value !== "object") return [[prefix, value]];
  return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
}

/** A copy of `target` with the leaf at `path` replaced. Only keys that already exist are written. @param {any} target @param {string} path @param {any} value */
export function setLeaf(target, path, value) {
  const [head, ...rest] = path.split(".");
  if (!Object.hasOwn(target, head)) return target;
  const copy = Array.isArray(target) ? [...target] : { ...target };
  copy[head] = rest.length ? setLeaf(target[head], rest.join("."), value) : value;
  return copy;
}

/** A result as words: numbers to 4 decimals, objects as "key value" pairs. @param {any} r @returns {string} */
export function showResult(r) {
  if (r === null || r === undefined) return "cannot be computed";
  if (typeof r === "number") return Number.isFinite(r) ? r.toLocaleString("en-US", { maximumFractionDigits: 4 }) : "cannot be computed";
  if (typeof r === "boolean") return r ? "yes" : "no";
  if (Array.isArray(r)) return r.map(showResult).join(", ");
  if (typeof r === "object") return Object.entries(r).map(([k, v]) => `${k} ${showResult(v)}`).join(" · ");
  return String(r);
}

function control(id, path, value, choices, formulaId) {
  const label = html`<span class="field__label">${path}</span>`;
  if (typeof value === "boolean") return html`<label class="check"><input type="checkbox" id=${id} data-formula=${formulaId} data-path=${path} .checked=${live(value)}> ${path}</label>`;
  if (choices) return html`<label class="field">${label}<select class="select" id=${id} data-formula=${formulaId} data-path=${path} .value=${live(String(value))}>${choices.map((c) => html`<option value=${c} ?selected=${c === value}>${c}</option>`)}</select></label>`;
  return html`<label class="field">${label}<input class="input" id=${id} type=${typeof value === "number" ? "number" : "text"} step="any" data-formula=${formulaId} data-path=${path} .value=${live(String(value))}></label>`;
}

const pairs = (o) => html`<div class="table-wrap"><table class="table"><tbody>${Object.entries(o).map(([k, v]) => html`<tr><th scope="row"><code>${k}</code></th><td>${typeof v === "object" ? JSON.stringify(v) : v}</td></tr>`)}</tbody></table></div>`;

/**
 * @param {{ formula: any, values: any, result: any, error?: string | null, busy?: boolean, options?: Record<string, string[]>, idPrefix?: string }} o
 * options: the allowed words of a text input, by its path
 */
export function formulaCard({ formula: f, values, result, error = null, busy = false, options = {}, idPrefix = "f" }) {
  const sources = { verified: "the source calls it verified", partial: "the source calls it partly verified", unverified: "the source calls it unverified" };
  return html`
    <p class="cluster"><span class=${"badge " + (f.confirmedInGame ? "badge--good" : "badge--warn")}>${f.confirmedInGame ? "confirmed in game" : "not confirmed in game"}</span>
      <span class="badge badge--muted">${sources[f.status] ?? f.status}</span></p>
    <div class="ui-fieldgrid">${leaves(values).map(([path, v]) => control(`${idPrefix}-${f.id}-${path}`, path, v, options[path], f.id))}</div>
    <div class="ui-stat" role="status" aria-live="polite"><span class="ui-stat__label">${busy ? "Result (working)" : "Result"}</span>
      <span class="ui-stat__value">${error ? "not computed" : showResult(result)}</span>${error ? html`<span class="text-warn">${error}</span>` : nothing}</div>
    <h3 class="small">Expression</h3>
    ${f.expression.map((line) => html`<div><code>${line}</code></div>`)}
    <h3 class="small">Variables</h3>${pairs(f.variables)}
    ${Object.keys(f.constants || {}).length ? html`<h3 class="small">Constants</h3>${pairs(f.constants)}` : nothing}
    ${f.conditions?.length ? html`<h3 class="small">Conditions</h3><ul class="small">${f.conditions.map((c) => html`<li>${c}</li>`)}</ul>` : nothing}
    <h3 class="small">Worked example</h3>
    <p class="small">${leaves(f.example.input).map(([k, v]) => `${k} = ${v}`).join(", ")} gives <b>${showResult(f.example.output)}</b></p>
    <p class="small muted">Contributors: ${f.contributors.join(", ")}</p>`;
}
