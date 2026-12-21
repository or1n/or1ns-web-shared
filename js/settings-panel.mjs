// Settings panel for the per-suite look: colours, density, motion, default menu position, width mode.
// Changes apply at once (live preview) and persist through saveSuiteSettings. One dialog for every app.
//   import { openSettingsPanel } from "/shared/js/settings-panel.mjs";   openSettingsPanel({ suite: "personal", opener: button });
// Native <dialog> gives the focus trap, Esc and aria-modal; drawing is lit-html only (Trusted Types safe).
import { html, render, nothing } from "./view.mjs";
import { SUITES, COLOR_TOKENS, DENSITY, MOTION, NAV, WIDTH_MODE, loadSuiteSettings, saveSuiteSettings, detectSuite } from "./suite-settings.mjs";
import { checkPair, parseColor, AA_TEXT } from "./contrast.mjs";

export const COLOR_LABELS = { accent: "Accent", accentInk: "Text on accent", background: "Background", surface: "Surface", text: "Text", muted: "Muted text", good: "Good", warn: "Warning", bad: "Bad" };
const SUITE_LABELS = { msclassic: "MSClassic", personal: "Personal", monoframe: "Monoframe" };
const MOTION_LABELS = { system: "Follow system", on: "On", off: "Off" };
const WIDTH_LABELS = { text: "Text", default: "Auto", wide: "Wide", full: "Full" };
const toHex = (c) => { const p = parseColor(c); return p ? "#" + p.map((v) => v.toString(16).padStart(2, "0")).join("") : "#000000"; };

/** Contrast warnings for a settings object plus the resolved colours: [{ pair, ratio }] of pairs under AA. Pure. */
export function contrastWarnings(resolved, min = AA_TEXT) {
  const pairs = [["Text on background", resolved.text, resolved.background], ["Text on accent", resolved.accentInk, resolved.accent]];
  return pairs.map(([pair, fg, bg]) => ({ pair, ...checkPair(fg, bg, min) })).filter((r) => !r.ok);
}

/** The colour a token shows right now (theme default when the owner has not set one). */
function resolveColors(root, settings) {
  const probe = root.ownerDocument.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  root.ownerDocument.body.append(probe);
  const out = {};
  for (const [k, token] of Object.entries(COLOR_TOKENS)) {
    probe.style.color = `var(${token})`;
    const defined = getComputedStyle(root).getPropertyValue(token).trim() !== "";   // a page without this token has no colour to compare
    out[k] = settings.colors[k] ?? (defined ? toHex(getComputedStyle(probe).color) : "");
  }
  probe.remove();
  return out;
}

export function openSettingsPanel({ suite = detectSuite(), opener = null, doc = document } = {}) {
  doc.querySelectorAll("dialog.ui-settings").forEach((d) => { /** @type {HTMLDialogElement} */ (d).close(); d.remove(); });   // one panel at a time
  const s0 = SUITES.includes(suite) ? suite : "msclassic";
  const root = doc.documentElement;
  const dlg = doc.createElement("dialog");
  dlg.className = "ui-settings";
  dlg.setAttribute("aria-labelledby", "ui-settings-title");
  doc.body.append(dlg);
  let state = loadSuiteSettings(s0);
  let saveState = "saved";
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let timer;

  const commit = (patch) => {
    saveState = "saving"; draw();
    state = saveSuiteSettings(s0, { ...state, ...patch, colors: patch.colors ?? state.colors });
    clearTimeout(timer);
    timer = setTimeout(() => { saveState = "saved"; draw(); }, 250);
    draw();
  };
  const setColor = (k, v) => commit({ colors: { ...state.colors, [k]: v } });
  const resetColor = (k) => { const c = { ...state.colors }; delete c[k]; commit({ colors: c }); };
  const resetAll = () => commit({ density: "comfortable", motion: "on", nav: null, widthMode: "default", colors: {} });

  const seg = (label, name, list, labels, current, set) => html`<fieldset class="ui-settings__group"><legend>${label}</legend>
    <div class="seg" role="group">${list.map((v) => html`<button type="button" class="seg__btn" aria-pressed=${String(current === v)} @click=${() => set(v)}>${labels[v] ?? v[0].toUpperCase() + v.slice(1)}</button>`)}</div></fieldset>`;

  function draw() {
    const resolved = resolveColors(root, state);
    const warns = contrastWarnings(resolved);
    render(html`<form method="dialog" class="ui-settings__form" @submit=${(e) => e.preventDefault()}>
      <header class="ui-settings__head"><h2 id="ui-settings-title">Look and layout</h2>
        <button type="button" class="btn btn--ghost btn--sm" aria-label="Close settings" @click=${shut}>Close</button></header>
      <p class="ui-settings__note">Editing the <strong>${SUITE_LABELS[s0]}</strong> suite. Changes apply at once, are saved on this device and only affect this suite.</p>
      <p class="ui-savestate" role="status" aria-live="polite" data-state=${saveState}>${saveState === "saving" ? "Saving…" : "Saved"}</p>
      ${warns.length ? html`<div class="ui-settings__warn" role="alert"><strong>Low contrast.</strong> ${warns.map((w) => html`<div>${w.pair}: ${w.ratio.toFixed(1)}:1, needs ${AA_TEXT}:1 (WCAG AA).</div>`)}</div>` : nothing}
      <section class="ui-settings__colors" aria-label="Colours"><h3>Colours</h3>
        <div class="ui-auto-grid">${Object.keys(COLOR_TOKENS).map((k) => html`<div class="ui-settings__color">
          <label for=${"ui-set-" + k}>${COLOR_LABELS[k]}</label>
          <input id=${"ui-set-" + k} type="color" .value=${toHex(resolved[k])} @input=${(e) => setColor(k, e.target.value)}>
          <code>${resolved[k] || "not set"}</code>
          <button type="button" class="btn btn--ghost btn--sm" ?disabled=${!(k in state.colors)} aria-label=${"Reset " + COLOR_LABELS[k]} @click=${() => resetColor(k)}>Reset</button></div>`)}</div></section>
      ${seg("Density", "density", DENSITY, {}, state.density, (v) => commit({ density: v }))}
      ${seg("Motion", "motion", MOTION, MOTION_LABELS, state.motion, (v) => commit({ motion: v }))}
      ${seg("Default menu position (first visit)", "nav", NAV, {}, state.nav, (v) => commit({ nav: v }))}
      ${seg("Page width", "width", WIDTH_MODE, WIDTH_LABELS, state.widthMode, (v) => commit({ widthMode: v }))}
      <footer class="ui-settings__foot"><button type="button" class="btn btn--sm" @click=${resetAll}>Reset this suite</button></footer>
    </form>`, dlg);
  }
  let done = false;
  const cleanup = () => { if (done) return; done = true; clearTimeout(timer); dlg.remove(); opener?.focus?.(); };   // idempotent: the close event may or may not follow dlg.close()
  const shut = () => { if (dlg.open) dlg.close(); cleanup(); };
  dlg.addEventListener("close", cleanup);
  dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); shut(); } });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) shut(); });
  draw();
  dlg.showModal();
  return dlg;
}
