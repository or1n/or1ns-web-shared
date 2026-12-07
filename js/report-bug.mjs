// "Report bug": a small floating button that opens a new GitHub issue in the repository of the app you are using.
// The page, browser and app id are filled in; you add what went wrong. The repositories are private, so only people
// with access to them can file the issue.
//
//   import { mountReportBug } from "/shared/js/report-bug.mjs";  mountReportBug("potions");
//   or: <script type="module" src="/shared/js/report-bug.mjs?app=potions"></script>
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
  reiskas: "or1ns-web-personal-expense-splitter",
  "app-inventory": "or1ns-web-personal-app-inventory",
  monoframe: "or1ns-web-monoframe",
  bwatcher: "or1ns-web-hub",
};
const OWNER = "or1n";

export function issueUrl(appId, title = "") {
  const repo = REPOS[appId] || "or1ns-web-shared";
  const body = `**What happened**\n\n\n**What I expected**\n\n\n---\nApp: ${appId}\nPage: ${location.pathname}\nBrowser: ${navigator.userAgent}\n`;
  return `https://github.com/${OWNER}/${repo}/issues/new?labels=bug&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

// GitHub's own bug icon (Octicons "bug-16", MIT licence)
export const BUG_SVG = '<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style="vertical-align:-2px"><path d="M4.72.22a.75.75 0 0 1 1.06 0l1 .999a3.488 3.488 0 0 1 2.441 0l.999-1a.748.748 0 0 1 1.265.332.75.75 0 0 1-.205.729l-.775.776c.616.63.995 1.493.995 2.444v.327c0 .1-.009.197-.025.292.408.14.764.392 1.029.722l1.968-.787a.75.75 0 0 1 .556 1.392L13 7.258V9h2.25a.75.75 0 0 1 0 1.5H13v.5c0 .409-.049.806-.141 1.186l2.17.868a.75.75 0 0 1-.557 1.392l-2.184-.873A4.997 4.997 0 0 1 8 16a4.997 4.997 0 0 1-4.288-2.427l-2.183.873a.75.75 0 0 1-.558-1.392l2.17-.868A5.036 5.036 0 0 1 3 11v-.5H.75a.75.75 0 0 1 0-1.5H3V7.258L.971 6.446a.75.75 0 0 1 .558-1.392l1.967.787c.265-.33.62-.583 1.03-.722a1.677 1.677 0 0 1-.026-.292V4.5c0-.951.38-1.814.995-2.444L4.72 1.28a.75.75 0 0 1 0-1.06Zm.53 6.28a.75.75 0 0 0-.75.75V11a3.5 3.5 0 1 0 7 0V7.25a.75.75 0 0 0-.75-.75ZM6.173 5h3.654A.172.172 0 0 0 10 4.827V4.5a2 2 0 1 0-4 0v.327c0 .096.077.173.173.173Z"/></svg>';

/** In a header: the first item of `host`, styled like the buttons next to it. Without a host: a small floating button. */
export function mountReportBug(appId, host = null) {
  if (!appId) return;
  const old = document.querySelector(".report-bug");
  if (old && (!host || old.parentElement === host)) return;
  old?.remove();
  if (host) {
    const a = document.createElement("a");
    a.className = "btn btn--ghost btn--sm report-bug-inline"; a.target = "_blank"; a.rel = "noopener";
    a.classList.add("report-bug");
    a.href = issueUrl(appId); a.title = "Report a bug on GitHub (opens a new issue)";
    a.innerHTML = BUG_SVG + '<span>Report bug</span>';
    a.style.cssText = "display:inline-flex;align-items:center;gap:.35rem;text-decoration:none";
    host.prepend(a);
    return;
  }
  const st = document.createElement("style");
  st.textContent = `.report-bug{position:fixed;right:12px;bottom:12px;z-index:60;display:inline-flex;gap:.35rem;align-items:center;padding:.35rem .7rem;border-radius:999px;font:13px/1.2 system-ui,"Segoe UI",sans-serif;text-decoration:none;color:var(--text,CanvasText);background:color-mix(in srgb,var(--surface,Canvas) 88%,transparent);border:1px solid var(--border,color-mix(in srgb,CanvasText 22%,transparent));box-shadow:0 2px 10px rgba(0,0,0,.18);opacity:.75;transition:opacity .15s}
.report-bug:hover,.report-bug:focus-visible{opacity:1}.report-bug:focus-visible{outline:2px solid var(--accent,Highlight);outline-offset:2px}
@media print{.report-bug{display:none}}`;
  document.head.appendChild(st);
  const a = document.createElement("a");
  a.className = "report-bug"; a.target = "_blank"; a.rel = "noopener";
  a.href = issueUrl(appId); a.title = "Report a bug on GitHub (opens a new issue)";
  a.innerHTML = BUG_SVG + 'Report bug';
  document.body.appendChild(a);
}

{
  const app = new URL(import.meta.url).searchParams.get("app");
  if (app) { const go = () => mountReportBug(app); if (document.readyState !== "loading") go(); else addEventListener("DOMContentLoaded", go); }
}
