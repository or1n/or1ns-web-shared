// Shared data states: loading, empty, error and stale, one look for every app (see ui-database-web-apps-shared.md).
//   import { skeletonTable, emptyState, errorBanner, freshnessBadge } from "/shared/js/data-states.mjs";
import { html, nothing, draw } from "./view.mjs";
import { skeleton } from "./skeleton.mjs";

/** Grey table rows while rows load. @param {{ rows?: number, cols?: number, label?: string }} [o] */
export function skeletonTable({ rows = 8, cols = 4, label = "Loading" } = {}) {
  return skeleton({ rows: Math.max(1, rows), cols: Math.max(1, cols), label });
}

/**
 * Nothing to show. kind "filtered" = rows exist but none match; "none" = no data yet.
 * @param {{ kind?: "filtered" | "none", what?: string, hint?: string, onClear?: () => void }} [o]
 */
export function emptyState({ kind = "none", what = "results", hint, onClear } = {}) {
  const filtered = kind === "filtered";
  const nl = !!globalThis.document?.documentElement?.lang?.startsWith("nl");
  const line = nl ? (filtered ? `Geen ${what} die bij je filters passen.` : `Nog geen ${what}.`) : (filtered ? `No ${what} match your filters.` : `No ${what} yet.`);
  return html`<div class="empty-state" role="status" data-kind=${kind}>
    <p>${line}</p>
    ${hint ? html`<p class="small muted">${hint}</p>` : nothing}
    ${filtered && onClear ? html`<button type="button" @click=${onClear}>${nl ? "Filters wissen" : "Clear filters"}</button>` : nothing}
  </div>`;
}

/** Failed request. Pass `error` (from hub.mjs) to show its message and the request id that is also in the hub log line.
 * @param {{ message?: string, error?: any, requestId?: string, onRetry?: () => void }} [o] */
export function errorBanner({ message = "Something went wrong.", error, requestId, onRetry } = {}) {
  requestId ||= error?.requestId || "";
  if (error?.message) message = (message === "Something went wrong." ? "" : message + ": ") + String(error.message).replace(/ [(]ref [0-9a-f]+[)]$/, "");
  return html`<div class="error-banner" role="alert">
    <span>${message}</span>
    ${requestId ? html`<code class="request-id">Request ${requestId}</code>` : nothing}
    ${onRetry ? html`<button type="button" @click=${onRetry}>Retry</button>` : nothing}
  </div>`;
}

/**
 * The page could not start (server off, request failed): the shared error banner with Retry, drawn into `host`, or into one box at the top of the page.
 * Use it in the catch of an app's start so a failed start never leaves a blank page or only a toast.
 * @param {any} error @param {{ message?: string, host?: HTMLElement | null, onRetry?: () => void }} [o] @returns {HTMLElement | null}
 */
export function showPageError(error, { message = "Could not load", host, onRetry = () => location.reload() } = {}) {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return null;
  const el = host || document.getElementById("page-error") || document.body.insertBefore(Object.assign(document.createElement("div"), { id: "page-error" }), document.body.firstChild);
  draw(errorBanner({ message, error, onRetry }), el); return el;
}

/** Age text: "just now", "5 min ago", "3 h ago", "2 d ago". @param {number} ms */
export function ageText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/**
 * Source and age of the data; marked stale once older than staleAfterMs.
 * @param {{ source?: string, updatedAt: number | string | Date, now?: number, staleAfterMs?: number }} o
 */
export function freshnessBadge({ source = "", updatedAt, now = Date.now(), staleAfterMs = 3600000 }) {
  const t = new Date(updatedAt).getTime();
  if (!Number.isFinite(t)) return html`<span class="freshness stale" data-stale="true">${source ? `${source}: ` : ""}unknown age</span>`;
  const age = now - t, stale = age > staleAfterMs;
  return html`<span class=${stale ? "freshness stale" : "freshness"} data-stale=${String(stale)}>${source ? `${source}: ` : ""}${ageText(age)}${stale ? " (stale)" : ""}</span>`;
}
