// A slim menu bar for the Personal suite apps (Planner, Resume Builder, Invoices and Quotes, Wie Betaalt Wat): links to each app, and a Storage
// button (where your data lives, and the optional copy to the server folder). It follows the page's own light/dark colours, or the system's.
//
//   import { mountSuiteBar } from "/shared/js/suite-bar.mjs";
//   mountSuiteBar({ appId: "resume", header: ["x-cv-app", "1"] });      // header: the app's request header for POST calls
//
// The apps are listed here on purpose: the personal pages are served by their own small servers, which do not serve /shared/apps.json.
export const PERSONAL = [
  { id: "planner", name: "Planner", glyph: "✔", url: "http://127.0.0.1:8780/" },
  { id: "resume", name: "Resume Builder", glyph: "✎", url: "http://127.0.0.1:8771/" },
  { id: "invoices", name: "Invoices and Quotes", glyph: "€", url: "http://127.0.0.1:8772/" },
  { id: "splitter", name: "Wie Betaalt Wat", glyph: "⇄", url: "http://127.0.0.1:8773/" },
];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const CSS = `
.suite-bar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .5rem;padding:.35rem .75rem;font:14px/1.3 system-ui,"Segoe UI",sans-serif;
  background:var(--surface,Canvas);color:var(--text,CanvasText);border-bottom:1px solid var(--border,color-mix(in srgb,CanvasText 18%,transparent));}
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

export function mountSuiteBar({ appId, header = null } = {}) {
  if (document.querySelector(".suite-bar")) return;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.className = "suite-bar"; bar.setAttribute("aria-label", "Personal apps");
  bar.innerHTML = `<span class="suite-bar__label">Personal</span>` + PERSONAL.map((a) => `<a href="${esc(a.url)}"${a.id === appId ? ' aria-current="page"' : ""}><span aria-hidden="true">${esc(a.glyph)}</span>${esc(a.name)}</a>`).join("") + `<span class="suite-bar__space"></span><button type="button" data-storage title="Where your data is saved">Storage</button>`;
  document.body.prepend(bar);
  bar.querySelector("[data-storage]").addEventListener("click", () => storageDialog(header));
}

async function call(path, header, body, base = "") {
  const h = { "Content-Type": "application/json" }; if (header) h[header[0]] = header[1];
  const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  return r.json();
}

/** The Storage dialog: your data lives on this PC; you may also copy it to the server folder (and pull it back). */
export async function storageDialog(header = null, base = "") {
  let s; try { s = await call("/api/storage", header, undefined, base); } catch { alert("This app's server did not answer."); return; }
  let d = document.querySelector("dialog.suite-dialog"); d?.remove();
  d = document.createElement("dialog"); d.className = "suite-dialog";
  const draw = (msg = "") => {
    d.innerHTML = `<h2>Where your data is saved</h2>
      <p>On this PC: <code>${esc(s.local)}</code>. Nothing needs the server to work.</p>
      <label><span><input type="checkbox" id="sd-on"${s.mirror.enabled ? " checked" : ""}> Also save a copy to the server folder (about once a minute, changed files only)</span></label>
      <label>Server folder<input type="text" id="sd-root" value="${esc(s.mirror.root)}"></label>
      <p class="small" style="opacity:.7;margin:.25rem 0">Copy goes to <code>${esc(s.serverFolder)}</code>. Later this can be a NAS share (for example <code>\\\\nas\\share\\userdata</code>).</p>
      <div class="row"><button type="button" id="sd-save">Save setting</button><button type="button" id="sd-sync">Copy to server now</button><button type="button" id="sd-pull">Get from server</button><button type="button" id="sd-close">Close</button></div>
      <p id="sd-msg" role="status">${esc(msg)}</p>`;
    d.querySelector("#sd-close").onclick = () => d.close();
    d.querySelector("#sd-save").onclick = async () => { const r = await call("/api/storage", header, { mirror: { enabled: d.querySelector("#sd-on").checked, root: d.querySelector("#sd-root").value } }, base); s.mirror = r.mirror; draw("Saved."); };
    d.querySelector("#sd-sync").onclick = async () => { const r = await call("/api/storage/sync", header, {}, base); draw(r.ok ? `Copied ${r.copied} file(s) to ${r.to}.` : r.error); };
    d.querySelector("#sd-pull").onclick = async () => { const r = await call("/api/storage/pull", header, {}, base); draw(r.ok ? `Got ${r.copied} file(s). Reload the page to see them.` : r.error); };
  };
  document.body.appendChild(d); draw(); d.showModal();
}

// Auto-mount when loaded as <script type="module" src="/shared/js/suite-bar.mjs?app=resume&header=x-cv-app"> (works under a strict CSP: no inline script).
{
  const q = new URL(import.meta.url).searchParams;
  if (q.get("app")) { const go = () => mountSuiteBar({ appId: q.get("app"), header: q.get("header") ? [q.get("header"), "1"] : null }); if (document.body) go(); else addEventListener("DOMContentLoaded", go); }
}
