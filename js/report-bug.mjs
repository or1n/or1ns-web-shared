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

export function mountReportBug(appId) {
  if (!appId || document.querySelector(".report-bug")) return;
  const st = document.createElement("style");
  st.textContent = `.report-bug{position:fixed;right:12px;bottom:12px;z-index:60;display:inline-flex;gap:.35rem;align-items:center;padding:.35rem .7rem;border-radius:999px;font:13px/1.2 system-ui,"Segoe UI",sans-serif;text-decoration:none;color:var(--text,CanvasText);background:color-mix(in srgb,var(--surface,Canvas) 88%,transparent);border:1px solid var(--border,color-mix(in srgb,CanvasText 22%,transparent));box-shadow:0 2px 10px rgba(0,0,0,.18);opacity:.75;transition:opacity .15s}
.report-bug:hover,.report-bug:focus-visible{opacity:1}.report-bug:focus-visible{outline:2px solid var(--accent,Highlight);outline-offset:2px}
@media print{.report-bug{display:none}}`;
  document.head.appendChild(st);
  const a = document.createElement("a");
  a.className = "report-bug"; a.target = "_blank"; a.rel = "noopener";
  a.href = issueUrl(appId); a.title = "Report a bug on GitHub (opens a new issue)";
  a.innerHTML = '<span aria-hidden="true">🐞</span>Report bug';
  document.body.appendChild(a);
}

{
  const app = new URL(import.meta.url).searchParams.get("app");
  if (app) { const go = () => mountReportBug(app); if (document.readyState !== "loading") go(); else addEventListener("DOMContentLoaded", go); }
}
