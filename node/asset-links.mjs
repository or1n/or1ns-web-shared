// Fingerprinted links in served HTML. A page links "/shared/design/ui.css" or "js/main.mjs"; this adds ?v=<fingerprint of that file>
// at serve time, so sharedCacheControl / fileCacheControl can keep it for a year (immutable) and an edit still shows at once
// (the file's fingerprint changes, so the page's link changes, and the HTML itself is revalidated with an ETag).
//
// What is rewritten: <script src> and <link href> that point to .js .mjs .css, either under /shared/ or relative to the page's own folder.
// What is NOT rewritten: external URLs, other absolute paths, anything with a query other than a plain ?v=, and JS imports inside modules.
// Imports stay plain on purpose: a module is identified by its full address, so one import written with ?v and another without would
// load (and run) the same file twice, and a dependency's new fingerprint would not reach an importer that is already kept as immutable.
// For the same reason a /shared/js/ module used as a <script type="module" src> is left alone (other modules import it plainly).
import { createHash } from "node:crypto";
import { join, dirname, normalize, sep, extname, relative } from "node:path";
import { moduleGraph, makeResolver } from "./module-graph.mjs";
import { cachedFile, fingerprint, isSharedAsset, makeSend, serveFile, servable, TYPES } from "./http.mjs";

const TAG = /<(script|link)\b[^>]*>/gi;
const ATTR = { script: /(\ssrc\s*=\s*)(["'])([^"']*)\2/i, link: /(\shref\s*=\s*)(["'])([^"']*)\2/i };
const ASSET = /\.(m?js|css)$/i;
const MEMO = new Map();   // html file -> { stamp, deps: [[file, stamp]], out: { body, tag } }

/** Splits a link into its path and whether it may be rewritten: plain ?v=... or no query; never a scheme, //host or #fragment. */
function splitLink(value) {
  if (!value || /^[a-z][a-z0-9+.-]*:|^\/\/|#/i.test(value)) return null;
  const m = /^([^?]*)(\?v=[\w.-]*)?$/.exec(value);
  return m && ASSET.test(m[1]) ? m[1] : null;
}

/** The file on disk for a link, or null when it points outside what this page may use. */
function fileFor(link, htmlFile, root, sharedRoot) {
  if (link.startsWith("/")) {
    if (!link.startsWith("/shared/")) return null;
    const rel = link.slice(8);
    return isSharedAsset(rel) ? join(sharedRoot, rel) : null;
  }
  const f = normalize(join(dirname(htmlFile), link));
  return f.startsWith(root + sep) ? f : null;
}

/**
 * The page with fingerprinted links, remembered until the page or one of the files it links to changes.
 * @param {string} htmlFile @param {string} root the folder this page is served from @param {string} sharedRoot the shared folder
 * @returns {Promise<{ body: Buffer, tag: string, gz: any, br: any }>} an entry for sendFast (its own ETag, compressed once)
 */
export async function linkedHtml(htmlFile, root, sharedRoot) {
  const page = await cachedFile(htmlFile);
  const hit = MEMO.get(htmlFile);
  if (hit && hit.stamp === page.stamp) {
    let same = true;
    for (const [f, st] of hit.deps) { try { if ((await cachedFile(f)).stamp !== st) { same = false; break; } } catch { same = false; break; } }
    if (same) return hit.out;
  }
  const deps = [], entries = [];
  const parts = [], text = page.body.toString("utf8");
  let last = 0;
  for (const m of text.matchAll(TAG)) {
    const tag = m[0], kind = m[1].toLowerCase();
    parts.push(text.slice(last, m.index)); last = m.index + tag.length;
    let out = tag;
    const a = ATTR[kind].exec(tag);
    const isLink = kind === "script" || /\brel\s*=\s*["']?(stylesheet|modulepreload)/i.test(tag);
    const path = a && isLink ? splitLink(a[3]) : null;
    if (path) {
      const file = fileFor(path, htmlFile, root, sharedRoot);
      if (kind === "script" && file && /type\s*=\s*["']module["']/i.test(tag)) entries.push(file);
      const sharedModule = /type\s*=\s*["']module["']/i.test(tag) && path.startsWith("/shared/js/");
      if (file && !sharedModule) {
        try {
          const e = await cachedFile(file);
          deps.push([file, e.stamp]);
          out = tag.replace(ATTR[kind], (_s, pre, q) => `${pre}${q}${path}?v=${fingerprint(e)}${q}`);
        } catch { /* missing file: the link stays as written */ }
      }
    }
    parts.push(out);
  }
  parts.push(text.slice(last));
  let html = parts.join("");
  if (entries.length) {   // modulepreload for the whole static import tree: the browser fetches it in parallel, not one level at a time
    try {
      const g = await moduleGraph(entries, { resolve: makeResolver(sharedRoot), read: async (file) => { try { const e = await cachedFile(file); deps.push([file, e.stamp]); return e.body.toString("utf8"); } catch { return null; } } });
      const hrefOf = (file) => file.startsWith(sharedRoot + sep) ? "/shared/" + relative(sharedRoot, file).split(sep).join("/") : file.startsWith(root + sep) ? relative(dirname(htmlFile), file).split(sep).join("/") : null;
      const links = g.files.filter((x) => !entries.includes(x)).map(hrefOf).filter(Boolean).map((h) => `<link rel="modulepreload" href="${h}">`).join("");
      if (links && html.includes("</head>")) html = html.replace("</head>", links + "</head>");
    } catch { /* no preload list: the page loads as before */ }
  }
  const body = Buffer.from(html);
  const out = { body, tag: `"${createHash("sha1").update(body).digest("base64url")}"`, gz: null, br: null, stamp: page.stamp };
  MEMO.set(htmlFile, { stamp: page.stamp, deps, out });
  return out;
}

/** Cache rule for an app's own js/css file: kept a year when ?v is its current fingerprint, else revalidated (ETag, 304). */
export function fileCacheControl(file, v, entry) {
  if (v && ASSET.test(extname(file)) && v === fingerprint(entry)) return "public, max-age=31536000, immutable";
  return "no-cache";
}

/**
 * One app file for a suite app (Personal, Monoframe): a page goes through linkedHtml, js/mjs/css get fileCacheControl,
 * everything else is served as before. Same folder rules as serveFile (never outside base, only servable types).
 * The answer goes out through req.suite.send (CSP, ETag, 304, gzip/brotli); a missing file throws ENOENT like serveFile.
 * @param {any} req @param {any} res @param {string} base the app folder @param {string} rel path under it @param {string} sharedRoot the shared folder
 */
export async function serveAppFile(req, res, base, rel, sharedRoot) {
  const file = normalize(join(base, rel));
  const plain = (status, text) => (req.suite?.send ?? makeSend())(req, res, status, text, "text/plain; charset=utf-8");
  if (file !== base && !file.startsWith(base + sep)) return plain(403, "Forbidden");
  if (!servable(file.slice(base.length))) return plain(404, "Not found");
  const ext = extname(file).toLowerCase(), send = req.suite?.send ?? makeSend();
  if (ext === ".html" && req.method === "GET") {
    const page = await linkedHtml(file, base, sharedRoot);
    res.setHeader("Cache-Control", "no-cache");
    return send(req, res, 200, page.body, TYPES[ext], page);
  }
  if ((ext === ".js" || ext === ".mjs" || ext === ".css") && (req.method === "GET" || req.method === "HEAD")) {
    const e = await cachedFile(file);
    res.setHeader("Cache-Control", fileCacheControl(file, new URL(req.url, "http://x").searchParams.get("v"), e));
    return send(req, res, 200, e.body, TYPES[ext], e);
  }
  return serveFile(res, base, rel);
}
