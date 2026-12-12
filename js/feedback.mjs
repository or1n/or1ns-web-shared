// Feedback for every action, in one place, so every app answers the same way:
// - busy(button, "Scanning…"): the button says what it is doing, shows a thin moving bar, ignores clicks and keeps
//   its focus (a disabled button would lose it); the returned function puts it back.
// - setEnabled(button, on, why): an unavailable button stays focusable (aria-disabled) and its tooltip says why.
// - flash(button, "Copied"): a short confirmation in the button itself.
// - track(promise): a thin bar along the top of the window while the page waits more than a moment for the server.
// - toast(text, { tone }): the result of an action, bottom right. Errors stay until they are closed; others go
//   after a few seconds, but not while the pointer or the focus is on them (WCAG 2.2.1).
// - jobsView(host).update(jobs): long jobs with their step, a progress bar, the time taken and the time left.
// Call initFeedback() once.
import { setTip } from "./tooltip.mjs";

/** 42 -> "0:42", 3725 -> "1:02:05". */
export function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`;
}

// ---- Busy and unavailable controls -------------------------------------------------------------

/** Marks a control busy. Returns a function that ends the busy state. */
export function busy(el, label = "") {
  if (!el || el.getAttribute("aria-busy") === "true") return () => {};
  const kids = [...el.childNodes];   // the same nodes come back (no re-parsing, lit-html parts keep working)
  // Keep the width, so the row does not jump while the label is shorter.
  el.style.minWidth = `${el.offsetWidth}px`;
  el.setAttribute("aria-busy", "true");
  if (label) el.textContent = label;
  return () => {
    el.removeAttribute("aria-busy");
    if (label) el.replaceChildren(...kids);
    el.style.minWidth = "";
  };
}

/** Runs fn while the control is busy, and always ends the busy state. */
export async function withBusy(el, label, fn) {
  const done = busy(el, label);
  try { return await fn(); } finally { done(); }
}

/** Makes a control available or not. Unavailable controls stay focusable, and their tooltip says why. */
export function setEnabled(el, on, whyNot = "") {
  if (!el) return;
  if (el.dataset.tipOn === undefined) el.dataset.tipOn = el.getAttribute("title") ?? el.dataset.tip ?? "";
  el.disabled = false;
  if (on) el.removeAttribute("aria-disabled");
  else el.setAttribute("aria-disabled", "true");
  setTip(el, on || !whyNot ? el.dataset.tipOn : whyNot);
}

/** A short confirmation inside the control ("Copied"), then the label comes back. */
export function flash(el, label, ms = 1600) {
  if (!el || el.dataset.flashing) return;
  const kids = [...el.childNodes];
  el.dataset.flashing = "1";
  el.style.minWidth = `${el.offsetWidth}px`;
  el.textContent = `✓ ${label}`;
  setTimeout(() => { el.replaceChildren(...kids); el.style.minWidth = ""; delete el.dataset.flashing; }, ms);
}

// ---- The request bar along the top ---------------------------------------------------------------

let pending = 0;
/** @type {ReturnType<typeof setTimeout> | 0} */ let loadingTimer = 0;

/** Shows the top bar while the promise runs, if it takes longer than `delay` ms. Returns the promise. */
export function track(promise, delay = 250) {
  if (typeof document === "undefined") return promise;
  pending++;
  if (pending === 1) loadingTimer = setTimeout(() => document.documentElement.setAttribute("data-loading", ""), delay);
  const end = () => {
    pending = Math.max(0, pending - 1);
    if (!pending) { clearTimeout(loadingTimer); document.documentElement.removeAttribute("data-loading"); }
  };
  promise.then(end, end);
  return promise;
}

// ---- Toasts --------------------------------------------------------------------------------------

const ICON = { good: "✓", warn: "!", bad: "!", info: "i" };
const TIMEOUT = { good: 5000, info: 6000, warn: 9000, bad: 0 };
const MAX_TOASTS = 4;
let toastHost = null;

function toastsEl() {
  if (toastHost?.isConnected) return toastHost;
  toastHost = document.createElement("div");
  toastHost.className = "toasts";
  toastHost.setAttribute("role", "region");
  toastHost.setAttribute("aria-label", "Messages");
  toastHost.setAttribute("aria-live", "polite");
  document.body.append(toastHost);
  return toastHost;
}

/**
 * Shows a message. tone: good | info | warn | bad. timeout in ms (0 = stays until closed).
 * action: { label, run } adds a button (for example "Show it").
 */
export function toast(message, { tone = "info", timeout = TIMEOUT[tone] ?? 6000, action = null } = {}) {
  if (typeof document === "undefined" || !message) return () => {};
  const host = toastsEl();
  const el = document.createElement("div");
  el.className = `toast toast--${tone}`;
  if (tone === "bad") el.setAttribute("role", "alert");
  const icon = document.createElement("span");
  icon.className = "toast__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = ICON[tone] || ICON.info;
  const text = document.createElement("div");
  text.className = "toast__text";
  text.textContent = message;
  const actions = document.createElement("div");
  actions.className = "toast__actions";
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--ghost btn--sm";
    b.textContent = action.label;
    b.addEventListener("click", () => { close(); action.run(); });
    actions.append(b);
  }
  const x = document.createElement("button");
  x.type = "button";
  x.className = "icon-btn";
  x.setAttribute("aria-label", "Close this message");
  x.title = "Close this message";
  x.textContent = "×";
  x.addEventListener("click", () => close());
  actions.append(x);
  el.append(icon, text, actions);
  host.append(el);
  while (host.children.length > MAX_TOASTS) host.firstElementChild.remove();

  /** @type {ReturnType<typeof setTimeout> | 0} */ let timer = 0;
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 200);
  }
  const arm = () => { clearTimeout(timer); if (timeout > 0) timer = setTimeout(close, timeout); };
  // Reading takes the time it takes: the timer waits while the pointer or the focus is on the message.
  el.addEventListener("pointerenter", () => clearTimeout(timer));
  el.addEventListener("pointerleave", () => { if (!el.contains(document.activeElement)) arm(); });
  el.addEventListener("focusin", () => clearTimeout(timer));
  el.addEventListener("focusout", (e) => { if (!el.contains(/** @type {Node} */ (e.relatedTarget))) arm(); });
  arm();
  return close;
}

// ---- Long jobs -------------------------------------------------------------------------------------

/**
 * A panel of long jobs. update(jobs) draws them in place (no flicker) and returns what changed:
 * { started: [job], finished: [job] }. A job: { id, title, detail, pct (0-100 or null), state: running | done | failed,
 * startedAt, endedAt?, leftS?, note? }.
 */
export function jobsView(host) {
  const recs = new Map();
  /** @type {ReturnType<typeof setInterval> | 0} */ let ticker = 0;

  const metaText = (r) => {
    const j = r.job;
    const secs = ((j.endedAt || Date.now()) - j.startedAt) / 1000;
    if (j.state === "done") return `done in ${fmtDuration(secs)}`;
    if (j.state === "failed") return `stopped after ${fmtDuration(secs)}`;
    const left = r.leftUntil ? Math.max(0, (r.leftUntil - Date.now()) / 1000) : null;
    return `${fmtDuration(secs)}${left != null ? ` · about ${fmtDuration(left)} left` : ""}`;
  };

  function create(j) {
    const el = document.createElement("div");
    el.dataset.job = j.id;
    el.setAttribute("role", "group");
    const parts = {};
    for (const [k, tag, cls] of [["icon", "span", "job__icon"], ["title", "span", "job__title"], ["meta", "span", "job__meta"], ["detail", "span", "job__detail"], ["meter", "div", "meter"], ["sub", "span", "job__sub"], ["subMeter", "div", "meter meter--sub"]]) {
      parts[k] = document.createElement(tag);
      parts[k].className = cls;
      el.append(parts[k]);
    }
    parts.icon.setAttribute("aria-hidden", "true");
    parts.meter.setAttribute("role", "progressbar");
    parts.meter.setAttribute("aria-valuemin", "0");
    parts.meter.setAttribute("aria-valuemax", "100");
    parts.fill = document.createElement("span");
    parts.fill.className = "meter__fill";
    parts.meter.append(parts.fill);
    // The task now running, under the whole run: its own bar and what it is doing (download size, speed, time left).
    parts.subMeter.setAttribute("role", "progressbar");
    parts.subMeter.setAttribute("aria-valuemin", "0");
    parts.subMeter.setAttribute("aria-valuemax", "100");
    parts.subFill = document.createElement("span");
    parts.subFill.className = "meter__fill";
    parts.subMeter.append(parts.subFill);
    return { el, parts };
  }

  function fill(r) {
    const j = r.job;
    const { el, parts } = r;
    el.className = `job job--${j.state}`;
    el.setAttribute("aria-label", j.title);
    parts.icon.textContent = j.state === "done" ? "✓" : j.state === "failed" ? "!" : "";
    parts.title.textContent = j.title;
    parts.detail.textContent = j.state === "running" ? (j.detail || "") : (j.note || j.detail || "");
    parts.meta.textContent = metaText(r);
    const known = j.state !== "running" || typeof j.pct === "number";
    const pct = j.state === "done" ? 100 : Math.max(0, Math.min(100, j.pct ?? 0));
    parts.meter.hidden = j.state === "failed";
    parts.meter.classList.toggle("meter--indeterminate", !known);
    parts.meter.setAttribute("aria-label", j.title);
    if (known) parts.meter.setAttribute("aria-valuenow", String(Math.round(pct)));
    else parts.meter.removeAttribute("aria-valuenow");
    parts.meter.setAttribute("aria-valuetext", `${known ? `${Math.round(pct)}%` : "working"}${j.detail ? `: ${j.detail}` : ""}`);
    parts.fill.style.setProperty("--pct", String(pct));
    const sub = j.state === "running" && (j.subDetail || typeof j.subPct === "number");
    parts.sub.hidden = !sub;
    parts.subMeter.hidden = !sub || typeof j.subPct !== "number";
    if (sub) {
      parts.sub.textContent = j.subDetail || "";
      if (typeof j.subPct === "number") {
        parts.subMeter.setAttribute("aria-label", `${j.title}: the task now running`);
        parts.subMeter.setAttribute("aria-valuenow", String(Math.round(j.subPct)));
        parts.subMeter.setAttribute("aria-valuetext", `${Math.round(j.subPct)}%${j.subDetail ? `: ${j.subDetail}` : ""}`);
        parts.subFill.style.setProperty("--pct", String(Math.max(0, Math.min(100, j.subPct))));
      }
    }
  }

  function update(jobs) {
    const changes = { started: [], finished: [] };
    const seen = new Set();
    for (const j of jobs) {
      seen.add(j.id);
      let r = recs.get(j.id);
      if (!r) {
        r = { ...create(j), state: null };
        recs.set(j.id, r);
        host.append(r.el);
        if (j.state === "running") changes.started.push(j);
      } else if (r.state === "running" && j.state !== "running") changes.finished.push(j);
      r.state = j.state;
      r.job = j;
      r.leftUntil = j.state === "running" && j.leftS != null ? Date.now() + j.leftS * 1000 : null;
      fill(r);
    }
    for (const [id, r] of recs) {
      if (seen.has(id)) continue;
      recs.delete(id);
      if (r.state === "running") changes.finished.push({ ...r.job, state: "done" });
      r.el.classList.add("is-leaving");
      setTimeout(() => r.el.remove(), 320);
    }
    clearInterval(ticker);
    // The clock ticks every second between the server's reports, so a long job always looks alive.
    if ([...recs.values()].some((r) => r.state === "running")) {
      ticker = setInterval(() => { for (const r of recs.values()) r.parts.meta.textContent = metaText(r); }, 1000);
    }
    return changes;
  }

  return { update, get running() { return [...recs.values()].filter((r) => r.state === "running").map((r) => r.job); } };
}

// ---- Start -----------------------------------------------------------------------------------------

let started = false;

/** Adds the top bar and makes busy and unavailable controls ignore clicks. Safe to call more than once. */
export function initFeedback() {
  if (started || typeof document === "undefined") return;
  started = true;
  const bar = document.createElement("div");
  bar.className = "activity";
  bar.setAttribute("aria-hidden", "true");
  document.body.prepend(bar);
  // A busy or unavailable control ignores clicks (and Enter or Space, which click it too), before any other handler.
  document.addEventListener("click", (e) => {
    const c = /** @type {Element} */ (e.target).closest?.('[aria-busy="true"], [aria-disabled="true"]');
    if (c && c.matches("button, a, summary, [role='button'], .btn")) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
}
