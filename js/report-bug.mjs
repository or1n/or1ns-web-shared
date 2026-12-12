// "Report": a button that files a bug, a feature request or an unexpected effect on GitHub, from inside the app.
// 1. It takes a screenshot of this tab (the browser asks which tab to share; pick this one). You can skip it.
// 2. You draw on it: pen, arrow, box, blur (hides names) and text, with undo.
// 3. You pick the kind, write a title and notes. App, version, page, browser and the last errors are added; you can see them first.
// 4. The hub creates the issue (it holds the GitHub sign-in; the page never sees a token). Similar open issues are shown,
//    so you can add to one instead of opening a copy. If GitHub is offline the hub keeps the report and sends it later.
// Without a hub (an app on its own server) it opens GitHub's "new issue" page with your text filled in and the picture on the clipboard.
//
//   import { mountReportBug } from "/shared/js/report-bug.mjs";  mountReportBug("potions");
//   or: <script type="module" src="/shared/js/report-bug.mjs?app=potions"></script>
//   Version shown in reports: <meta name="app-version" content="1.2.3"> or window.APP_VERSION.
export const REPOS = {
  "sin-builder": "or1ns-web-msclassic-sin-builder",
  "scroll-lab": "or1ns-web-msclassic-scroll-lab",
  nx: "or1ns-web-msclassic-nx-portfolio",
  "market-compass": "or1ns-web-msclassic-market",
  potions: "or1ns-web-msclassic-potions",
  buffs: "or1ns-web-msclassic-hub",
  wiki: "or1ns-web-msclassic-hub",
  hub: "or1ns-web-msclassic-hub",
  planner: "or1ns-web-personal-planner",
  resume: "or1ns-web-personal-resume-builder",
  invoices: "or1ns-web-personal-invoice-builder",
  splitter: "or1ns-web-personal-expense-splitter",
  "app-inventory": "or1ns-web-personal-app-inventory",
  monoframe: "or1ns-web-monoframe",
  bwatcher: "or1ns-web-hub",
};
const OWNER = "or1n";
const KINDS = [["bug", "Bug"], ["feature", "Feature request"], ["effect", "Unexpected effect"]];

export function issueUrl(appId, title = "", notes = "") {
  const repo = REPOS[appId] || "or1ns-web-shared";
  const body = `${notes || "**What happened**\n\n\n**What I expected**\n\n"}\n\n---\nApp: ${appId}\nPage: ${typeof location !== "undefined" ? location.pathname : ""}\nBrowser: ${typeof navigator !== "undefined" ? navigator.userAgent : ""}\n`;
  return `https://github.com/${OWNER}/${repo}/issues/new?labels=bug&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

// GitHub's own bug icon (Octicons "bug-16", MIT licence)
import { html, nothing, render } from "./view.mjs";
export const BUG_SVG = html`<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style="vertical-align:-2px"><path d="M4.72.22a.75.75 0 0 1 1.06 0l1 .999a3.488 3.488 0 0 1 2.441 0l.999-1a.748.748 0 0 1 1.265.332.75.75 0 0 1-.205.729l-.775.776c.616.63.995 1.493.995 2.444v.327c0 .1-.009.197-.025.292.408.14.764.392 1.029.722l1.968-.787a.75.75 0 0 1 .556 1.392L13 7.258V9h2.250a.75.75 0 0 1 0 1.5H13v.5c0 .409-.049.806-.141 1.186l2.17.868a.75.75 0 0 1-.557 1.392l-2.184-.873A4.997 4.997 0 0 1 8 16a4.997 4.997 0 0 1-4.288-2.427l-2.183.873a.75.75 0 0 1-.558-1.392l2.17-.868A5.036 5.036 0 0 1 3 11v-.5H.75a.75.75 0 0 1 0-1.5H3V7.258L.971 6.446a.75.75 0 0 1 .558-1.392l1.967.787c.265-.33.62-.583 1.030-.722a1.677 1.677 0 0 1-.026-.292V4.5c0-.951.38-1.814.995-2.444L4.72 1.28a.75.75 0 0 1 0-1.06Zm.53 6.28a.75.75 0 0 0-.75.75V11a3.5 3.5 0 1 0 7 0V7.25a.75.75 0 0 0-.75-.75ZM6.173 5h3.654A.172.172 0 0 0 10 4.827V4.5a2 2 0 1 0-4 0v.327c0 .096.077.173.173.173Z"/></svg>`;


// the last errors on this page, sent with a report
const ERRORS = [];
if (typeof window !== "undefined" && !/** @type {any} */ (window).__fbErrors) {
  /** @type {any} */ (window).__fbErrors = ERRORS;
  const keep = (s) => { ERRORS.push(new Date().toISOString().slice(11, 19) + " " + String(s).slice(0, 500)); if (ERRORS.length > 50) ERRORS.shift(); };
  addEventListener("error", (e) => keep(`${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`));
  addEventListener("unhandledrejection", (e) => keep("promise: " + (e.reason?.message || e.reason)));
  const ce = console.error.bind(console);
  console.error = (...a) => { try { keep(a.map((x) => x?.message || (typeof x === "string" ? x : JSON.stringify(x))).join(" ")); } catch { /* unprintable */ } ce(...a); };
}

function context(appId) {
  return {
    app: appId,
    version: /** @type {HTMLMetaElement} */ (document.querySelector('meta[name="app-version"]'))?.content || /** @type {any} */ (window).APP_VERSION || "",
    page: location.pathname + location.search + location.hash,
    browser: navigator.userAgent,
    screen: `${innerWidth}x${innerHeight} @${devicePixelRatio}`,
    theme: document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
    time: new Date().toISOString(),
    errors: [...ERRORS],
  };
}

/** One frame of this tab, as a canvas, or null when the user says no. */
async function grab() {
  if (!navigator.mediaDevices?.getDisplayMedia) return null;
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(/** @type {any} */ ({ video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" }));
    const v = document.createElement("video"); v.srcObject = stream; v.muted = true; await v.play();
    await new Promise((r) => setTimeout(r, 250)); // let the share bar settle
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    return c;
  } catch { return null; } finally { stream?.getTracks().forEach((t) => t.stop()); }
}

const CSS = `
.fb{width:min(1100px,96vw);max-height:94vh;padding:0;border:1px solid var(--border,#8884);border-radius:var(--radius,10px);background:var(--surface,Canvas);color:var(--text,CanvasText);font:14px/1.4 var(--font,system-ui,"Segoe UI",sans-serif)}
.fb::backdrop{background:rgba(0,0,0,.45)}
.fb form{display:grid;grid-template-columns:minmax(0,1fr) 320px;max-height:94vh}
.fb__canvas{display:flex;flex-direction:column;min-width:0;border-right:1px solid var(--border,#8884)}
.fb__tools{display:flex;flex-wrap:wrap;gap:4px;padding:8px;border-bottom:1px solid var(--border,#8884);align-items:center}
.fb__tools button{min-width:32px}
.fb__tools button[aria-pressed="true"]{outline:2px solid var(--accent,Highlight);outline-offset:-2px}
.fb__stage{overflow:auto;flex:1;background:repeating-conic-gradient(#8881 0 25%,transparent 0 50%) 0 0/16px 16px;display:grid;place-items:center;min-height:240px}
.fb__stage canvas{max-width:100%;height:auto;cursor:crosshair;touch-action:none;box-shadow:0 2px 12px #0004}
.fb__empty{padding:2rem;text-align:center;color:var(--muted,GrayText)}
.fb__side{display:flex;flex-direction:column;gap:10px;padding:14px;overflow:auto}
.fb__side h2{margin:0;font-size:16px}
.fb__kinds{display:flex;gap:4px;flex-wrap:wrap}
.fb__kinds label{flex:1;text-align:center;padding:6px 4px;border:1px solid var(--border,#8884);border-radius:6px;cursor:pointer;font-size:13px;position:relative}
.fb__kinds input{position:absolute;opacity:0;pointer-events:none}
.fb__kinds label:has(input:checked){border-color:var(--accent,Highlight);background:color-mix(in srgb,var(--accent,Highlight) 16%,transparent);font-weight:600}
.fb__kinds label:has(input:focus-visible){outline:2px solid var(--accent,Highlight)}
.fb__side label.f{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--muted,GrayText)}
.fb__side input[type=text],.fb__side textarea{font:inherit;color:var(--text,CanvasText);background:var(--surface-2,Field);border:1px solid var(--border,#8884);border-radius:6px;padding:6px 8px}
.fb__side textarea{resize:vertical;min-height:90px}
.fb__similar{font-size:12px;margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.fb__details{font-size:12px}.fb__details pre{white-space:pre-wrap;max-height:180px;overflow:auto;background:var(--surface-2,#8881);padding:6px;border-radius:6px}
.fb__actions{display:flex;gap:8px;justify-content:flex-end;margin-top:auto;padding-top:6px}
.fb__msg{font-size:12px;color:var(--muted,GrayText);min-height:1em;margin:0}
.fb__msg.bad{color:var(--bad,#c4314b)}
@media (max-width:760px){.fb form{grid-template-columns:1fr}.fb__canvas{border-right:0;border-bottom:1px solid var(--border,#8884)}}
@media print{.report-bug{display:none}}`;
function styles() { if (document.getElementById("fb-css")) return; const st = document.createElement("style"); st.id = "fb-css"; st.textContent = CSS; document.head.appendChild(st); }

/** The drawing layer: drawings are kept as shapes, so undo works and the original image stays untouched. */
function annotator(stage, base) {
  const c = document.createElement("canvas"); c.width = base.width; c.height = base.height;
  stage.replaceChildren(c);
  const g = c.getContext("2d");
  const shapes = []; let tool = "pen", color = "#e5243b", cur = null;
  const lw = Math.max(3, Math.round(base.width / 400));
  const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)]; };
  function paint(s) {
    g.save(); g.strokeStyle = g.fillStyle = s.color; g.lineWidth = lw; g.lineCap = g.lineJoin = "round";
    const [x0, y0] = s.pts[0], [x1, y1] = s.pts[s.pts.length - 1];
    if (s.tool === "pen") { g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    if (s.tool === "box") g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    if (s.tool === "arrow") {
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const a = Math.atan2(y1 - y0, x1 - x0), h = lw * 5;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45)); g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45)); g.closePath(); g.fill();
    }
    if (s.tool === "blur") {
      const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), hh = Math.abs(y1 - y0);
      if (w > 2 && hh > 2) { const px = Math.max(8, Math.round(base.width / 120)); g.imageSmoothingEnabled = false; const t = document.createElement("canvas"); t.width = Math.max(1, w / px); t.height = Math.max(1, hh / px); t.getContext("2d").drawImage(base, x, y, w, hh, 0, 0, t.width, t.height); g.drawImage(t, 0, 0, t.width, t.height, x, y, w, hh); }
    }
    if (s.tool === "text" && s.text) {
      const fs = lw * 6; g.font = `600 ${fs}px system-ui,sans-serif`; g.textBaseline = "top";
      const w = g.measureText(s.text).width; g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(x0 - 4, y0 - 4, w + 8, fs + 8); g.fillStyle = s.color; g.fillText(s.text, x0, y0);
    }
    g.restore();
  }
  function redraw() { g.drawImage(base, 0, 0); shapes.forEach(paint); if (cur) paint(cur); }
  redraw();
  c.addEventListener("pointerdown", (e) => {
    if (tool === "text") { const text = prompt("Text on the screenshot"); if (text) { shapes.push({ tool, color, pts: [pt(e)], text }); redraw(); } return; }
    c.setPointerCapture(e.pointerId); cur = { tool, color, pts: [pt(e), pt(e)] };
  });
  c.addEventListener("pointermove", (e) => { if (!cur) return; if (cur.tool === "pen") cur.pts.push(pt(e)); else cur.pts[1] = pt(e); redraw(); });
  const end = () => { if (cur) { shapes.push(cur); cur = null; redraw(); } };
  c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  return {
    set tool(t) { tool = t; }, set color(v) { color = v; },
    undo() { shapes.pop(); redraw(); }, clear() { shapes.length = 0; redraw(); },
    image() { // a smaller JPEG keeps the upload light; text stays readable
      const k = Math.min(1, 1800 / c.width); const o = document.createElement("canvas"); o.width = c.width * k; o.height = c.height * k;
      o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o.toDataURL("image/jpeg", 0.85);
    },
  };
}

/** Opens the report window. `kind` preselects bug / feature / effect. */
export async function openReport(appId, kind = "bug") {
  styles();
  const shot = await grab(); // before the dialog opens, so it is not in the picture
  const d = document.createElement("dialog"); d.className = "fb"; d.setAttribute("aria-label", "Report to GitHub");
  const ctx = context(appId);
  const TOOLS = [["pen", "Pen", "✎"], ["arrow", "Arrow", "➚"], ["box", "Box", "▭"], ["blur", "Blur (hide names)", "▦"], ["text", "Text", "T"]];
  render(html`<form method="dialog">
    <section class="fb__canvas">
      <div class="fb__tools" role="toolbar" aria-label="Drawing tools">
        ${TOOLS.map(([t, n, ic], i) => html`<button type="button" class="btn btn--ghost btn--sm" data-tool=${t} title=${n} aria-label=${n} aria-pressed=${i ? "false" : "true"}>${ic}</button>`)}
        <input type="color" value="#e5243b" title="Colour" aria-label="Colour" data-color>
        <button type="button" class="btn btn--ghost btn--sm" data-undo title="Undo (Ctrl+Z)">Undo</button>
        <button type="button" class="btn btn--ghost btn--sm" data-clear title="Remove all drawings">Clear</button>
        <button type="button" class="btn btn--ghost btn--sm" data-retake title="Take the screenshot again">New screenshot</button>
      </div>
      <div class="fb__stage" data-stage></div>
    </section>
    <section class="fb__side">
      <h2>Report to GitHub</h2>
      <div class="fb__kinds" role="radiogroup" aria-label="Kind">${KINDS.map(([k, n]) => html`<label><input type="radio" name="kind" value=${k} ?checked=${k === kind}>${n}</label>`)}</div>
      <label class="f">Title<input type="text" name="title" maxlength="200" required placeholder="Short and specific" autocomplete="off"></label>
      <ul class="fb__similar" data-similar hidden></ul>
      <label class="f"><span data-notes-label>What happened</span><textarea name="notes" placeholder="Steps, what you clicked, what you saw"></textarea></label>
      <label class="f" data-expected>What I expected<textarea name="expected" rows="2"></textarea></label>
      <label class="check"><input type="checkbox" name="withShot" ?checked=${!!shot} ?disabled=${!shot}> Include the screenshot</label>
      <details class="fb__details"><summary>What is sent with it</summary><pre>${JSON.stringify(ctx, null, 1)}</pre></details>
      <p class="fb__msg" role="status" data-msg></p>
      <div class="fb__actions"><button type="submit" class="btn btn--primary" value="send" data-send>Send</button><button type="submit" class="btn btn--ghost" value="cancel" formnovalidate>Cancel</button></div>
    </section></form>`, d);
  document.body.appendChild(d);
  const $ = (s) => d.querySelector(s), form = /** @type {HTMLFormElement} */ (d.querySelector("form")), titleEl = /** @type {HTMLInputElement} */ (form.elements.namedItem("title")), msg = $("[data-msg]");
  let ann = null, base = shot;
  const show = () => { if (base) ann = annotator($("[data-stage]"), base); else { const p = document.createElement("p"); p.className = "fb__empty"; p.textContent = 'No screenshot. Use "New screenshot" and pick this tab, or send without one.'; $("[data-stage]").replaceChildren(p); } };
  show();
  d.querySelectorAll("[data-tool]").forEach((b) => /** @type {HTMLElement} */ (b).onclick = () => { d.querySelectorAll("[data-tool]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); if (ann) ann.tool = /** @type {HTMLElement} */ (b).dataset.tool; });
  $("[data-color]").oninput = (e) => { if (ann) ann.color = e.target.value; };
  $("[data-undo]").onclick = () => ann?.undo(); $("[data-clear]").onclick = () => ann?.clear();
  d.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "z" && !/TEXTAREA|INPUT/.test(/** @type {Element} */ (e.target).tagName)) { e.preventDefault(); ann?.undo(); } });
  $("[data-retake]").onclick = async () => { d.close("retake"); const c = await grab(); d.showModal(); if (c) { base = c; show(); form.withShot.disabled = false; form.withShot.checked = true; } };
  const kindChanged = () => { const k = form.kind.value; $("[data-expected]").hidden = k === "feature"; $("[data-notes-label]").textContent = k === "feature" ? "What should it do, and why" : "What happened"; };
  form.addEventListener("change", kindChanged); kindChanged();

  // similar open issues, so a report can go onto one instead of a copy
  /** @type {ReturnType<typeof setTimeout> | 0} */ let t = 0;
  let addTo = null;
  titleEl.addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => {
    const ul = $("[data-similar]"); const q = titleEl.value.trim(); if (q.length < 6) { ul.hidden = true; return; }
    try {
      const r = await fetch(`/api/feedback/similar?app=${encodeURIComponent(appId)}&title=${encodeURIComponent(q)}`).then((x) => (x.ok ? x.json() : { issues: [] }));
      ul.hidden = !r.issues.length;
      render(r.issues.length ? html`<li><b>Similar open issues</b></li>${r.issues.map((i) => html`<li><label><input type="radio" name="addTo" value=${i.number}> add to</label> <a href=${i.url} target="_blank" rel="noopener">#${i.number} ${i.title}</a></li>`)}<li><label><input type="radio" name="addTo" value="" checked> a new issue</label></li>` : nothing, ul);
    } catch { ul.hidden = true; }
  }, 500); });
  form.addEventListener("change", (e) => { if (/** @type {HTMLInputElement} */ (e.target).name === "addTo") addTo = /** @type {HTMLInputElement} */ (e.target).value || null; });

  form.addEventListener("submit", async (e) => {
    if (/** @type {HTMLInputElement} */ (e.submitter)?.value !== "send") return; // Cancel closes the dialog by itself
    e.preventDefault();
    const rep = { kind: form.kind.value, title: titleEl.value.trim(), notes: form.notes.value.trim(), expected: form.kind.value === "feature" ? "" : form.expected.value.trim(), addTo, context: context(appId), screenshot: form.withShot.checked && ann ? ann.image() : null };
    const btn = $("[data-send]"); btn.disabled = true; msg.className = "fb__msg"; msg.textContent = "Sending…";
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rep) });
      if (r.status === 404 || r.status === 405) throw new Error("nohub");
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      d.close();
      const text = j.queued ? `Saved. GitHub could not be reached (${j.why}); the hub sends it later.` : `Sent as #${j.number}.`;
      try { const { toast } = await import("./feedback.mjs"); toast(text, { tone: j.queued ? "warn" : "good", action: j.url ? { label: "Open", run: () => open(j.url, "_blank", "noopener") } : null }); } catch { alert(text); }
    } catch (err) {
      if (err.message === "nohub" || err instanceof TypeError) { // no hub: GitHub's own form, with the text filled in and the picture on the clipboard
        if (rep.screenshot) try { const b = await (await fetch(rep.screenshot)).blob(); await navigator.clipboard.write([new ClipboardItem({ [b.type]: b })]); } catch { /* paste not possible */ }
        open(issueUrl(appId, rep.title, `${rep.notes}${rep.expected ? "\n\n**What I expected**\n" + rep.expected : ""}${rep.screenshot ? "\n\n(the screenshot is on the clipboard: paste it here)" : ""}`), "_blank", "noopener");
        d.close(); return;
      }
      msg.className = "fb__msg bad"; msg.textContent = "Not sent: " + err.message; btn.disabled = false;
    }
  });
  d.addEventListener("close", () => { if (d.returnValue !== "retake") d.remove(); d.returnValue = ""; });
  d.showModal(); titleEl.focus();
}

/** In a header: the first item of `host`, styled like the buttons next to it. Without a host: a small floating button. */
export function mountReportBug(appId, host = null) {
  if (!appId) return;
  const old = document.querySelector(".report-bug");
  if (old && (!host || old.parentElement === host)) return;
  old?.remove();
  const b = document.createElement("button");
  b.type = "button"; b.className = "report-bug";
  b.title = "Report a bug, ask for a feature or tell about an unexpected effect (goes to GitHub, with a screenshot you can draw on)";
  render(html`${BUG_SVG}<span>Report</span>`, b);
  b.onclick = () => openReport(appId);
  if (host) {
    b.classList.add("btn", "btn--ghost", "btn--sm", "report-bug-inline");
    b.style.cssText = "display:inline-flex;align-items:center;gap:.35rem";
    host.prepend(b);
    return;
  }
  const st = document.createElement("style");
  st.textContent = `.report-bug{position:fixed;right:12px;bottom:12px;z-index:60;display:inline-flex;gap:.35rem;align-items:center;padding:.35rem .7rem;border-radius:999px;font:13px/1.2 system-ui,"Segoe UI",sans-serif;cursor:pointer;color:var(--text,CanvasText);background:color-mix(in srgb,var(--surface,Canvas) 88%,transparent);border:1px solid var(--border,color-mix(in srgb,CanvasText 22%,transparent));box-shadow:0 2px 10px rgba(0,0,0,.18);opacity:.75;transition:opacity .15s}
.report-bug:hover,.report-bug:focus-visible{opacity:1}.report-bug:focus-visible{outline:2px solid var(--accent,Highlight);outline-offset:2px}
@media print{.report-bug{display:none}}`;
  document.head.appendChild(st);
  document.body.appendChild(b);
}

if (typeof document !== "undefined") {
  const app = new URL(import.meta.url).searchParams.get("app");
  if (app) { const go = () => mountReportBug(app); if (document.readyState !== "loading") go(); else addEventListener("DOMContentLoaded", go); }
}
