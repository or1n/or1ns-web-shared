// Files a bug report, feature request or "unexpected effect" as a GitHub issue, with a screenshot, in one PRIVATE repository (REPORT_REPO).
// Reports and screenshots are private: nothing is sent unless GitHub says that repository is private.
// The browser never sees a token: the server reads it from the GitHub CLI (`gh auth token`) or GITHUB_TOKEN.
// The screenshot is committed to the branch `feedback-assets` of that repository (GitHub's API has no issue attachments),
// and the issue links to it. If GitHub cannot be reached, the report waits in <queueDir> and is sent later.
//
//   import { routeIssueReport } from "../../../shared/node/issue-report.mjs";
//   if (await routeIssueReport(req, res, p, { send, readBody, queueDir })) return;
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { safeFetch } from "./safe-fetch.mjs";
import { REPORT_REPO } from "../js/report-bug.mjs";

const OWNER = "or1n";
const BRANCH = "feedback-assets";
const KINDS = { bug: { label: "bug", word: "Bug" }, feature: { label: "enhancement", word: "Feature request" }, effect: { label: "unexpected effect", word: "Unexpected effect" } };
const API = "https://api.github.com";

let cached = null;
function token() {
  if (process.env.GITHUB_TOKEN) return Promise.resolve(process.env.GITHUB_TOKEN);
  if (cached) return Promise.resolve(cached);
  return new Promise((ok, fail) => execFile("gh", ["auth", "token"], { timeout: 10000, windowsHide: true }, (e, out) => {
    if (e || !String(out).trim()) return fail(new Error("no GitHub sign-in on this PC (run: gh auth login)"));
    cached = String(out).trim(); ok(cached);
  }));
}

async function gh(path, opts = {}) {
  const r = await safeFetch(API + path, {
    allow: ["api.github.com"], timeoutMs: 30000, maxBytes: 10_000_000, maxPerMinute: 60,
    ...opts,
    headers: { Authorization: `Bearer ${await token()}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "or1n-feedback", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
  });
  const body = r.status === 204 || !r.bytes.length ? null : (() => { try { return r.json(); } catch { return null; } })();
  if (!r.ok) { const e = /** @type {Error & { status?: number }} */ (new Error(`GitHub ${r.status}: ${body?.message || r.statusText}`)); e.status = r.status; throw e; }
  return body;
}

/** Refuses (error.refused) unless the report repository is private; asked before every report. */
async function requirePrivate(api) {
  const info = await api(`/repos/${OWNER}/${REPORT_REPO}`);
  if (info?.private !== true) throw Object.assign(new Error(`${OWNER}/${REPORT_REPO} is not private: nothing was sent`), { refused: true });
}

/** The asset branch, made from the default branch the first time. */
async function ensureBranch(repo, gh) {
  try { await gh(`/repos/${OWNER}/${repo}/git/ref/heads/${BRANCH}`); return; } catch (e) { if (e.status !== 404) throw e; }
  const info = await gh(`/repos/${OWNER}/${repo}`);
  const base = await gh(`/repos/${OWNER}/${repo}/git/ref/heads/${info.default_branch}`);
  await gh(`/repos/${OWNER}/${repo}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: base.object.sha }) });
}

async function uploadShot(repo, id, dataUrl, gh) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) return null;
  await ensureBranch(repo, gh);
  const path = `feedback/${id}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
  await gh(`/repos/${OWNER}/${repo}/contents/${path}`, { method: "PUT", body: JSON.stringify({ message: `Screenshot for report ${id}`, content: m[2], branch: BRANCH }) });
  return `https://github.com/${OWNER}/${repo}/blob/${BRANCH}/${path}?raw=true`;
}

/** Open issues with a similar title, so a report can be added to one instead of opening a copy. */
export async function similarIssues(title) {
  const repo = REPORT_REPO;
  const words = String(title).toLowerCase().match(/[a-z0-9]{4,}/g)?.slice(0, 6) || [];
  if (!words.length) return [];
  const q = encodeURIComponent(`repo:${OWNER}/${repo} is:issue is:open in:title ${words.join(" ")}`);
  const r = await gh(`/search/issues?q=${q}&per_page=5`).catch(() => ({ items: [] }));
  return (r.items || []).map((i) => ({ number: i.number, title: i.title, url: i.html_url }));
}

const clip = (s, n) => String(s ?? "").slice(0, n);
const fence = (s) => "```\n" + String(s).replace(/```/g, "'''") + "\n```";

export function issueBody(rep, shotUrl) {
  const k = KINDS[rep.kind] || KINDS.bug;
  const ctx = rep.context || {};
  const parts = [`**${k.word}**`, "", clip(rep.notes, 8000) || "_(no notes)_"];
  if (rep.expected) parts.push("", "**What I expected**", "", clip(rep.expected, 4000));
  if (shotUrl) parts.push("", "**Screenshot** (with drawings)", "", `![screenshot](${shotUrl})`);
  parts.push("", "<details><summary>Details sent with this report</summary>", "",
    `App: ${clip(ctx.app, 60)}  `, `Version: ${clip(ctx.version, 40)}  `, `Page: ${clip(ctx.page, 300)}  `,
    `Browser: ${clip(ctx.browser, 300)}  `, `Screen: ${clip(ctx.screen, 40)}  `, `Theme: ${clip(ctx.theme, 20)}  `, `Time: ${clip(ctx.time, 40)}`);
  if (Array.isArray(ctx.errors) && ctx.errors.length) parts.push("", "Recent errors:", fence(ctx.errors.slice(-30).map((e) => clip(e, 500)).join("\n")));
  parts.push("", "</details>");
  return parts.join("\n");
}

/** Sends one report; returns { number, url }. */
export async function fileIssue(rep, api = gh) {
  const repo = REPORT_REPO;
  await requirePrivate(api);
  const k = KINDS[rep.kind] || KINDS.bug;
  const id = rep.id || new Date().toISOString().replace(/\D/g, "").slice(0, 14) + Math.random().toString(36).slice(2, 6);
  const shot = rep.screenshot ? await uploadShot(repo, id, rep.screenshot, api) : null;
  const body = issueBody(rep, shot);
  if (rep.addTo) {
    const c = await api(`/repos/${OWNER}/${repo}/issues/${Number(rep.addTo)}/comments`, { method: "POST", body: JSON.stringify({ body }) });
    return { number: Number(rep.addTo), url: c.html_url, repo };
  }
  const title = `[${clip(rep.context?.app, 40) || "app"}] ${clip(rep.title, 200).trim() || k.word}`;
  let issue;
  try { issue = await api(`/repos/${OWNER}/${repo}/issues`, { method: "POST", body: JSON.stringify({ title, body, labels: [k.label, "from app"] }) }); }
  catch (e) { if (e.status !== 422) throw e; issue = await api(`/repos/${OWNER}/${repo}/issues`, { method: "POST", body: JSON.stringify({ title, body }) }); } // a label the repo does not allow
  return { number: issue.number, url: issue.html_url, repo };
}

/** Sends the reports that waited; called on start and every 10 minutes. */
export async function flushQueue(queueDir, log = console.warn) {
  let names = [];
  try { names = (await readdir(queueDir)).filter((n) => n.endsWith(".json")); } catch { return 0; }
  let sent = 0;
  for (const n of names) {
    try { const rep = JSON.parse(await readFile(join(queueDir, n), "utf8")); const r = await fileIssue(rep); await unlink(join(queueDir, n)); sent++; log(`feedback: queued report sent as ${r.url}`); }
    catch (e) {
      log(`feedback: ${n} still waiting (${e.message})`);
      if (e?.name === "TypeError" || e?.name === "TimeoutError") break;   // no network: the rest would fail too; a refused report does not hold up the others
    }
  }
  return sent;
}

let timer = null;
/** POST /api/feedback { kind, title, notes, expected?, screenshot?, addTo?, context }, GET /api/feedback/similar?app=&title=, GET /api/feedback/status */
export async function routeIssueReport(req, res, p, { send, readBody, queueDir }) {
  if (!p.startsWith("/api/feedback")) return false;
  if (!timer) { timer = setInterval(() => flushQueue(queueDir), 600e3); timer.unref?.(); flushQueue(queueDir); }
  const url = new URL(req.url, "http://x");
  if (req.method === "GET" && p === "/api/feedback/status") {
    let queued = 0; try { queued = (await readdir(queueDir)).filter((n) => n.endsWith(".json")).length; } catch { /* none */ }
    let signedIn = true; try { await token(); } catch { signedIn = false; }
    send(req, res, 200, { ok: true, signedIn, queued }); return true;
  }
  if (req.method === "GET" && p === "/api/feedback/similar") {
    send(req, res, 200, { issues: await similarIssues(url.searchParams.get("title") || "").catch(() => []) }); return true;
  }
  if (req.method === "POST" && p === "/api/feedback") {
    let rep;
    try { rep = JSON.parse(await readBody(req)); } catch { send(req, res, 400, { error: "bad JSON" }); return true; }
    if (!KINDS[rep.kind]) { send(req, res, 400, { error: "kind must be bug, feature or effect" }); return true; }
    if (!String(rep.notes || "").trim() && !String(rep.title || "").trim()) { send(req, res, 400, { error: "write a title or a note" }); return true; }
    rep.id = new Date().toISOString().replace(/\D/g, "").slice(0, 14) + Math.random().toString(36).slice(2, 6);
    try { const r = await fileIssue(rep); send(req, res, 200, { ok: true, ...r }); }
    catch (e) {
      if (e?.refused) { send(req, res, 409, { error: e.message }); return true; }
      await mkdir(queueDir, { recursive: true });
      await writeFile(join(queueDir, rep.id + ".json"), JSON.stringify(rep));
      console.warn("[issue-report] queued:", e?.message); send(req, res, 202, { ok: true, queued: true, why: "could not reach GitHub; saved to send later" });
    }
    return true;
  }
  return false;
}
