// A slim menu bar for the Personal suite apps (Planner, Resume Builder, Invoices and Quotes, Splitter): links to each app, and a Storage
// button (where your data lives, and the optional copy to the server folder). It follows the page's own light/dark colours, or the system's.
//
//   import { mountSuiteBar } from "/shared/js/suite-bar.mjs";
//   mountSuiteBar({ appId: "resume", header: ["x-cv-app", "1"] });      // header: the app's request header for POST calls
//
// The apps are listed here on purpose: the personal pages are served by their own small servers, which do not serve /shared/apps.json.
// another suite's address on this same machine name, so the links work on 127.0.0.1, localhost or a NAS name alike
const at = (port, path) => (typeof location !== "undefined" ? `${location.protocol}//${location.hostname}:${port}` : "") + path;
export const PERSONAL = [
  { id: "planner", name: "Planner", glyph: "✔", url: at(8780, "/planner/") },
  { id: "resume", name: "Resume Builder", glyph: "✎", url: at(8780, "/resume/") },
  { id: "invoices", name: "Invoices and Quotes", glyph: "€", url: at(8780, "/invoices/") },
  { id: "splitter", name: "Expense Splitter", glyph: "⇄", url: at(8780, "/splitter/") },
  { id: "app-inventory", name: "App Inventory", glyph: "▦", url: at(8780, "/app-inventory/") },
  { id: "home-inventory", name: "Home Inventory", glyph: "⌂", url: at(8780, "/home-inventory/") },
];
import { getPref, setPref, applyPrefs, tr } from "./suite-prefs.mjs";
import { mountReportBug } from "./report-bug.mjs";
import { html, nothing, render, fresh, sty } from "./view.mjs";
import { adoptCss } from "./css-sheet.mjs";

const CSS = `
.suite-bar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .5rem;padding:.4rem .9rem;font:14px/1.3 system-ui,"Segoe UI",sans-serif;
  background:color-mix(in srgb,var(--surface,Canvas) 82%,transparent);backdrop-filter:blur(12px) saturate(1.4);-webkit-backdrop-filter:blur(12px) saturate(1.4);box-shadow:0 1px 12px rgba(0,0,0,.18);color:var(--text,CanvasText);border-bottom:1px solid var(--border,color-mix(in srgb,CanvasText 18%,transparent));}
.suite-bar__label{font-weight:700;letter-spacing:.04em;text-transform:uppercase;font-size:.72rem;opacity:.65;margin-right:.25rem}
.suite-bar a,.suite-bar button{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .65rem;border-radius:999px;border:1px solid transparent;background:transparent;color:inherit;text-decoration:none;cursor:pointer;font:inherit;transition:background .15s,border-color .15s,transform .1s}
.suite-bar a:hover,.suite-bar button:hover{background:color-mix(in srgb,currentColor 10%,transparent);border-color:color-mix(in srgb,currentColor 25%,transparent)}
.suite-bar a:active,.suite-bar button:active{transform:scale(.97)}
.suite-bar a:focus-visible,.suite-bar button:focus-visible{outline:2px solid var(--accent,Highlight);outline-offset:2px}
.suite-bar a[aria-current=page]{background:var(--accent,Highlight);color:var(--accent-ink,HighlightText);font-weight:600}
.suite-bar__space{flex:1}
dialog.suite-dialog{border:1px solid var(--border,color-mix(in srgb,CanvasText 25%,transparent));border-radius:12px;padding:1rem 1.25rem;max-width:min(34rem,92vw);background:var(--surface,Canvas);color:var(--text,CanvasText);font:14px/1.45 system-ui,"Segoe UI",sans-serif}
dialog.suite-dialog::backdrop{background:rgba(0,0,0,.45)}
dialog.suite-dialog h2{margin:0 0 .5rem;font-size:1.1rem} dialog.suite-dialog code{word-break:break-all}
dialog.suite-dialog label{display:grid;gap:.2rem;margin:.5rem 0} dialog.suite-dialog input[type=text]{padding:.4rem .5rem;border-radius:6px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);background:transparent;color:inherit}
dialog.suite-dialog .row{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.75rem}
`;

// The bar's own words in both languages; each app translates its own page (it listens for the "suite:prefs" event).
const T = {
  en: { label: "Personal", planner: "Planner", resume: "Resume Builder", invoices: "Invoices and Quotes", splitter: "Expense Splitter", storage: "Storage", storageTip: "Where your data is saved", dark: "Dark", light: "Light", themeTip: "Light or dark, the same in every app", langTip: "Language of the apps: English or Dutch" },
  nl: { label: "Persoonlijk", planner: "Planner", resume: "Cv-bouwer", invoices: "Facturen en offertes", splitter: "Kosten delen", storage: "Opslag", storageTip: "Waar je gegevens staan", dark: "Donker", light: "Licht", themeTip: "Licht of donker, in elke app hetzelfde", langTip: "Taal van de apps: Engels of Nederlands" },
};
/** @param {{ appId?: string, header?: any }} [o] */
export function mountSuiteBar({ appId, header = null } = {}) {
  if (document.querySelector(".suite-bar")) return;
  applyPrefs();
  mountReportBug(appId);
  adoptCss(CSS, document, window, "suite-bar-css");
  const bar = document.createElement("nav"); bar.className = "suite-bar"; bar.setAttribute("aria-label", "Personal apps");
  const draw = () => {
    const t = (k) => tr(T, k), dark = getPref("theme") !== "light", nl = getPref("lang") === "nl";
    render(html`<span class="suite-bar__label">${t("label")}</span>${PERSONAL.map((a) => html`<a href=${a.url} aria-current=${a.id === appId ? "page" : nothing}><span aria-hidden="true">${a.glyph}</span>${t(a.id)}</a>`)}<span class="suite-bar__space"></span><button type="button" data-lang-toggle title=${t("langTip")} aria-label=${t("langTip")}><b>${nl ? "NL" : "EN"}</b><span aria-hidden="true" ${sty("opacity:.55")}>${nl ? "EN" : "NL"}</span></button><button type="button" data-theme-toggle title=${t("themeTip")} aria-pressed=${String(dark)}><span aria-hidden="true">${dark ? "☾" : "☀"}</span>${t(dark ? "dark" : "light")}</button><button type="button" data-storage title=${t("storageTip")}>${t("storage")}</button>`, bar);
  };
  draw();
  document.body.prepend(bar);
  bar.addEventListener("click", (e) => {
    if (/** @type {Element} */ (e.target).closest("[data-storage]")) storageDialog(header);
    else if (/** @type {Element} */ (e.target).closest("[data-theme-toggle]")) setPref("theme", getPref("theme") === "light" ? "dark" : "light");
    else if (/** @type {Element} */ (e.target).closest("[data-lang-toggle]")) setPref("lang", getPref("lang") === "nl" ? "en" : "nl");
  });
  addEventListener("suite:prefs", draw);
}

async function call(path, header, body, base = "") {
  const h = { "Content-Type": "application/json" }; if (header) h[header[0]] = header[1];
  const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  return r.json();
}

/** The Storage dialog: your data lives on this PC; you may also copy it to the server folder (and pull it back). */
export async function storageDialog(header = null, base = "") {
  let s; try { s = await call("/api/storage", header, undefined, base); } catch { alert("This app's server did not answer."); return; }
  /** @type {HTMLDialogElement} */ let d = document.querySelector("dialog.suite-dialog"); d?.remove();
  d = document.createElement("dialog"); d.className = "suite-dialog";
  const draw = (msg = "") => {
    fresh(html`<h2>Where your data is saved</h2>
      <p>On this PC: <code>${s.local}</code>. Nothing needs the server to work.</p>
      <label><span><input type="checkbox" id="sd-on" ?checked=${!!s.mirror.enabled}> Also save a copy to the server folder (about once a minute, changed files only)</span></label>
      <label>Server folder<input type="text" id="sd-root" .value=${s.mirror.root || ""}></label>
      <p class="small" ${sty("opacity:.7;margin:.25rem 0")}>Copy goes to <code>${s.serverFolder}</code>. Later this can be a NAS share (for example <code>${String.raw`\\nas\share\userdata`}</code>).</p>
      <div class="row"><button type="button" id="sd-save">Save setting</button><button type="button" id="sd-sync">Copy to server now</button><button type="button" id="sd-pull">Get from server</button><button type="button" id="sd-close">Close</button></div>
      <p id="sd-msg" role="status">${msg}</p>`, d);
    /** @type {HTMLElement} */ (d.querySelector("#sd-close")).onclick = () => d.close();
    /** @type {HTMLElement} */ (d.querySelector("#sd-save")).onclick = async () => { const r = await call("/api/storage", header, { mirror: { enabled: /** @type {HTMLInputElement} */ (d.querySelector("#sd-on")).checked, root: /** @type {HTMLInputElement} */ (d.querySelector("#sd-root")).value } }, base); s.mirror = r.mirror; draw("Saved."); };
    /** @type {HTMLElement} */ (d.querySelector("#sd-sync")).onclick = async () => { const r = await call("/api/storage/sync", header, {}, base); draw(r.ok ? `Copied ${r.copied} file(s) to ${r.to}.` : r.error); };
    /** @type {HTMLElement} */ (d.querySelector("#sd-pull")).onclick = async () => { const r = await call("/api/storage/pull", header, {}, base); draw(r.ok ? `Got ${r.copied} file(s). Reload the page to see them.` : r.error); };
  };
  document.body.appendChild(d); draw(); d.showModal();
}

// Auto-mount when loaded as <script type="module" src="/shared/js/suite-bar.mjs?app=resume&header=x-cv-app"> (works under a strict CSP: no inline script).
{
  const q = new URL(import.meta.url).searchParams;
  // the personal apps get the same header as MSClassic (shell.mjs): menu on top / left / right, arrange blocks, corners, cursor size, theme,
  // plus the language switch and Storage; only the colours of the personal profile differ. The old slim bar is the fallback.
  // shell=minimal: a plain website. Only a light / dark switch in the header, no app menu, layout, language or storage.
  //   <script type="module" src="/shared/js/suite-bar.mjs?app=monoframe&suite=monoframe&shell=minimal">
  if (q.get("app") && q.get("shell") === "minimal") {
    const go = async () => {
      const { initTheme } = await import("./ui.mjs");
      document.documentElement.dataset.suite = q.get("suite") || "personal";
      document.documentElement.dataset.shell = "minimal";
      const host = document.querySelector(".topbar__actions") || document.querySelector("header") || document.body;
      const b = document.createElement("button"); b.type = "button"; b.className = "btn btn--ghost btn--sm theme-toggle";
      const icon = document.createElement("span"); icon.id = "theme-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = "☾"; b.append(icon);
      host.appendChild(b);
      mountReportBug(q.get("app"), host);
      initTheme({ button: b, icon, key: (q.get("suite") || "site") + ".theme" });
    };
    if (document.readyState !== "loading") go(); else addEventListener("DOMContentLoaded", go);
  } else if (q.get("app")) {
    const appId = q.get("app"), header = q.get("header") ? [q.get("header"), "1"] : null;
    const go = async () => {
      try {
        const { initShell } = await import("./shell.mjs");
        document.documentElement.dataset.suite = q.get("suite") || "personal";
        const ownTheme = !!document.getElementById("btn-theme") || !!document.getElementById("theme-btn");
        if (!await initShell({ appId, theme: !ownTheme, liveReload: false, arrange: [".app-content", "main"] })) mountSuiteBar({ appId, header });
      } catch { mountSuiteBar({ appId, header }); }
    };
    if (document.readyState !== "loading") go(); else addEventListener("DOMContentLoaded", go);
  }
}
