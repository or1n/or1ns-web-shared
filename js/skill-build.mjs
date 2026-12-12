// Skill build: a character's skills per job with the skill points it can spend. One table for every app (Sin Builder, Buff Watch).
// Data comes from the hub (/api/skill-build: job line, SP per job, max levels, icons, buff lengths per level); the limits come from
// the hub's formulas (/formulas/jobs.mjs), so both apps cap levels the same way. Levels are kept by skill name: { "Haste": 20 }.
import { clampLevels } from "/formulas/jobs.mjs";
import { html, nothing } from "./view.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const cache = new Map();

/** { job, level, line, jobs: [{ job, sp, skills: [{ name, max, icon, durations, buff, … }] }] } from the hub (kept 10 minutes). */
export async function loadSkillBuild(job, level) {
  const k = `${job}|${level}`, hit = cache.get(k);
  if (hit && Date.now() - hit.at < 600000) return hit.data;
  const r = await fetch(`/api/skill-build?job=${encodeURIComponent(job || "")}&level=${encodeURIComponent(level || "")}`);
  if (!r.ok) throw new Error(`skill build: hub answered ${r.status}`);
  const data = await r.json(); cache.set(k, { at: Date.now(), data }); return data;
}

const byJob = (data) => Object.fromEntries(data.jobs.map((j) => [j.job, j.skills]));
const spOf = (data) => Object.fromEntries(data.jobs.map((j) => [j.job, j.sp]));
/** Levels that fit: no skill above its max, no job above its SP. */
export const fitLevels = (data, levels) => clampLevels(levels || {}, byJob(data), spOf(data));
export const usedSP = (data, levels, job) => (data.jobs.find((j) => j.job === job)?.skills || []).reduce((a, s) => a + (Number(levels?.[s.name]) || 0), 0);
/** Seconds a buff lasts at the level in the build (null when the hub has no table for it). */
export function buffSeconds(skill, level) { const t = skill?.durations; if (!t || !level) return null; return t[Math.min(t.length, level) - 1] ?? null; }
export const fmtSeconds = (sec) => (sec == null ? "" : sec >= 60 ? Math.floor(sec / 60) + " min" + (sec % 60 ? " " + (sec % 60) + " s" : "") : sec + " s");

/**
 * The table: one column per job (Beginner, 1st, 2nd …), each with "SP used of total" and a row per skill (icon, name, what it does
 * at that level, level box). opts.effect(skill, level) adds an app's own line (the Sin Builder's damage numbers); opts.only filters.
 */
export function skillBuildHtml(data, levels, opts = {}) {
  const lv = levels || {};
  const cols = data.jobs.map((j) => {
    const used = usedSP(data, lv, j.job), left = j.sp == null ? null : j.sp - used;
    const list = j.skills.filter((s) => !opts.only || opts.only(s));
    const head = `<h4 class="small skill-head">${esc(j.job)}${j.skills[0]?.rank && j.job !== "Beginner" ? ` <span class="muted">(${esc(j.skills[0].rank)})</span>` : ""} <span class="${left != null && left < 0 ? "neg" : "muted"}">SP ${used}${j.sp == null ? "" : ` of ${j.sp}`}${left > 0 ? `, ${left} left` : left < 0 ? `, ${-left} too many` : ""}</span></h4>`;
    const rows = list.map((s) => {
      const v = Number(lv[s.name]) || 0, cap = Math.min(s.max, v + (left == null ? s.max : Math.max(0, left)));
      const what = [opts.effect?.(s, v), s.buff && s.durations ? (v ? fmtSeconds(buffSeconds(s, v)) : "buff") : ""].filter(Boolean).join(" · ");
      const n = esc(s.name);
      return `<div class="skill-card${v ? " is-set" : ""}" data-skill="${n}" title="${esc(s.description || "")}">${s.icon ? `<img src="${esc(s.icon)}" alt="">` : `<span class="skill-card__noicon"></span>`}<b class="skill-card__name">${n}</b><span class="skill-card__step" data-stepper="sm"><input class="skill-lv" data-skb="${n}" type="number" min="0" max="${cap}" value="${v}" title="Level 0 to ${s.max}${left == null ? "" : `; ${Math.max(0, left)} SP left for ${esc(j.job)}`}" aria-label="${n} level"></span><span class="small muted">max ${s.max}</span>${what ? `<span class="small muted">${esc(what)}</span>` : ""}</div>`;
    }).join("");
    return `<div class="skill-col">${head}${rows ? `<div class="skill-cards">${rows}</div>` : `<p class="small muted">No skills.</p>`}</div>`;
  }).join("");
  return `<div class="skill-build" style="--skb-cols:${data.jobs.length}">${cols}</div>${data.note && data.jobs.some((j) => j.sp == null) ? `<p class="small muted">${esc(data.note)}</p>` : ""}`;
}

/** The same table as a lit-html template (every value is text). Draw it with fresh(): the level boxes get their stepper buttons after. */
export function skillBuildView(data, levels, opts = {}) {
  const lv = levels || {};
  const col = (j) => {
    const used = usedSP(data, lv, j.job), left = j.sp == null ? null : j.sp - used;
    const list = j.skills.filter((s) => !opts.only || opts.only(s));
    const head = html`<h4 class="small skill-head">${j.job}${j.skills[0]?.rank && j.job !== "Beginner" ? html` <span class="muted">(${j.skills[0].rank})</span>` : nothing} <span class=${left != null && left < 0 ? "neg" : "muted"}>SP ${used}${j.sp == null ? "" : ` of ${j.sp}`}${left > 0 ? `, ${left} left` : left < 0 ? `, ${-left} too many` : ""}</span></h4>`;
    const card = (s) => {
      const v = Number(lv[s.name]) || 0, cap = Math.min(s.max, v + (left == null ? s.max : Math.max(0, left)));
      const what = [opts.effect?.(s, v), s.buff && s.durations ? (v ? fmtSeconds(buffSeconds(s, v)) : "buff") : ""].filter(Boolean).join(" · ");
      return html`<div class=${"skill-card" + (v ? " is-set" : "")} data-skill=${s.name} title=${s.description || ""}>${s.icon ? html`<img src=${s.icon} alt="">` : html`<span class="skill-card__noicon"></span>`}<b class="skill-card__name">${s.name}</b><span class="skill-card__step" data-stepper="sm"><input class="skill-lv" data-skb=${s.name} type="number" min="0" max=${cap} value=${v} title=${`Level 0 to ${s.max}${left == null ? "" : `; ${Math.max(0, left)} SP left for ${j.job}`}`} aria-label=${s.name + " level"}></span><span class="small muted">max ${s.max}</span>${what ? html`<span class="small muted">${what}</span>` : nothing}</div>`;
    };
    return html`<div class="skill-col">${head}${list.length ? html`<div class="skill-cards">${list.map(card)}</div>` : html`<p class="small muted">No skills.</p>`}</div>`;
  };
  return html`<div class="skill-build" style=${`--skb-cols:${data.jobs.length}`}>${data.jobs.map(col)}</div>${data.note && data.jobs.some((j) => j.sp == null) ? html`<p class="small muted">${data.note}</p>` : nothing}`;
}

/** Level boxes: a change is clamped to what fits, then onChange(levels) gets the whole build. */
export function bindSkillBuild(host, data, getLevels, onChange) {
  host.addEventListener("change", (e) => {
    const inp = e.target.closest?.("[data-skb]"); if (!inp) return;
    const next = { ...(getLevels() || {}) };
    const s = data.jobs.flatMap((j) => j.skills).find((x) => x.name === inp.dataset.skb);
    const job = s?.job, sp = data.jobs.find((j) => j.job === job)?.sp;
    const room = sp == null ? Infinity : sp - usedSP(data, next, job) + (Number(next[s?.name]) || 0);
    next[inp.dataset.skb] = Math.max(0, Math.min(s?.max ?? 0, room, Math.floor(Number(inp.value) || 0)));
    onChange(fitLevels(data, next));
  });
}
