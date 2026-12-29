// The whole page of a register app: profile picker, key figures and the register itself. The app gives its words, fields and figures.
//   registerPage({ header: "x-home-inventory-app", strings: { en, nl }, fields: (t) => [...], figures: (summary, t, money) => [[label, text]],
//     extra: (t, money) => [{ label, value, num }] })
import { html, draw, fresh } from "./view.mjs";
import { ask } from "./dialog.mjs";
import { toast, initFeedback } from "./feedback.mjs";
import { showPageError } from "./data-states.mjs";
import { appI18n, applyStatic } from "./i18n-app.mjs";
import { tileView } from "./parts.mjs";
import { formatCents } from "./money.mjs";
import { registerView } from "./register-view.mjs";
import { hubNames } from "./hub-names.mjs";

/** @param {{ header: string, strings: any, fields: (t: any) => any[], figures: (summary: any, t: any, money: (c: number) => string) => any[][], extra?: (t: any, money: (c: number) => string) => any[] }} o */
export function registerPage({ header, strings, fields, figures, extra = (_t, _money) => [] }) {
  const { t, locale } = appI18n(strings);
  const state = { profile: "main", demo: "jane-doe", data: null, editing: null };
  const $ = (s) => /** @type {any} */ (document.querySelector(s));
  const money = (c) => formatCents(c, locale());

  async function call(path, body = {}) {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", [header]: "1" }, body: JSON.stringify({ profile: state.profile, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    return j;
  }
  async function load() {
    try { state.data = await call("api/list"); $("#page-error")?.remove(); render(); }
    catch (e) { showPageError(e, { message: t("couldNotLoad"), host: undefined, onRetry: load }); }
  }
  async function change(path, body, done) {
    try { await call(path, body); toast(t(done)); return true; } catch (e) { toast(e.message, { tone: "warn" }); return false; }
  }
  const save = async (values, form) => {
    if (!(await change("api/save", { record: { ...values, id: state.editing?.id ?? "" } }, "saved"))) return;
    state.editing = null; form.reset(); await load();
  };
  const remove = async (row) => {
    if (!(await ask({ title: t("delTitle"), text: row.name || "", ok: t("del"), cancel: t("cancel"), tone: "danger" }))) return;
    if (await change("api/delete", { id: row.id }, "deleted")) { state.editing = null; await load(); }
  };

  function render() {
    const d = state.data;
    if (!d) return;
    draw(html`<div class="stack">
      ${state.profile === state.demo ? html`<section class="ui-card ui-card--pad"><p>${t("demo")} <button class="btn btn--sm" type="button" @click=${() => goProfile("main")}>${t("own")}</button></p></section>` : ""}
      ${tileView(t("figures"), html`<div class="stats">${figures(d.summary, t, money).map(([label, value]) => html`<div class="stat"><span class="stat__label">${label}</span><span class="stat__value">${value}</span></div>`)}</div>`)}
      ${tileView(t("list"), registerView({
        fields: fields(t), rows: d.rows, extra: extra(t, money), editing: state.editing, locale: locale(),
        labels: { add: t("add"), save: t("save"), cancel: t("cancel"), edit: t("edit"), del: t("del"), empty: t("empty"), actions: t("actions") },
        onSave: save, onEdit: (r) => { state.editing = r; render(); }, onCancel: () => { state.editing = null; render(); }, onDelete: remove,
      }))}
    </div>`, $("#app"));
  }

  function goProfile(name) { const u = new URL(location.href); u.searchParams.set("profile", name); location.href = u.href; }

  async function start() {
    initFeedback?.();
    const info = await fetch("api/profiles").then((r) => r.json());
    state.demo = info.demo;
    const asked = new URLSearchParams(location.search).get("profile");
    state.profile = asked && info.profiles.includes(asked) ? asked : info.default;
    const pick = $("#profile-pick");
    fresh(html`${info.profiles.map((n) => html`<option value=${n} ?selected=${n === state.profile}>${n}</option>`)}`, pick);
    pick.addEventListener("change", () => goProfile(pick.value));
    const relabel = () => { applyStatic(t); document.title = t("title"); render(); };
    addEventListener("suite:prefs", relabel);
    relabel();
    if (fields(t).some((f) => f.list)) hubNames(() => state.profile);
    await load();
  }
  return start().catch((e) => showPageError(e, { message: t("couldNotLoad") }));
}

/** The words every register page shares; an app's own dictionary is merged over them. */
export const REGISTER_WORDS = {
  en: { profile: "Profile", couldNotLoad: "The list could not be loaded", demo: "This is the made-up example business.", own: "Use my own list", figures: "Key figures", add: "Add", save: "Save", cancel: "Cancel", edit: "Edit", del: "Delete", delTitle: "Delete this record?", saved: "Saved", deleted: "Deleted", empty: "Nothing here yet.", actions: "Actions" },
  nl: { profile: "Profiel", couldNotLoad: "De lijst kon niet worden geladen", demo: "Dit is de verzonnen voorbeeldonderneming.", own: "Mijn eigen lijst gebruiken", figures: "Kerncijfers", add: "Toevoegen", save: "Opslaan", cancel: "Annuleren", edit: "Wijzigen", del: "Verwijderen", delTitle: "Deze regel verwijderen?", saved: "Opgeslagen", deleted: "Verwijderd", empty: "Hier staat nog niets.", actions: "Acties" },
};
