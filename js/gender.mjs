// Equipment can be gender-locked (a male Dark Shadow top is not the female one). One setting for every app: it lives in this browser
// (all apps share an origin) and in the hub's preferences, so the Chrome extension on cozy.markets reads the same one.
// The game id of an equip says who can wear it: tops 1040 / 1041, overalls 1050 / 1051 and bottoms 1060 / 1061 are male / female.
import { html } from "./view.mjs";
const MALE = new Set([1040, 1050, 1060]), FEMALE = new Set([1041, 1051, 1061]);
export const GENDERS = [["any", "Any gender"], ["male", "Male"], ["female", "Female"]];
export const genderOf = (gameId) => { const p = Math.floor(Number(gameId) / 1000); return MALE.has(p) ? "male" : FEMALE.has(p) ? "female" : null; };
const KEY = "msc.gender";
export function getGender() { try { const g = localStorage.getItem(KEY); return g === "female" ? "female" : "male"; } catch { return "male"; } }   // one of the two: a character is male or female
export function setGender(g) {
  try { localStorage.setItem(KEY, g); } catch { /* storage blocked */ }
  try { fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "gender", value: g }) }).catch(() => {}); } catch { /* hub off */ }
}
/** true when the piece may be worn by `want` (unisex pieces and unknown ones always pass). */
export const genderOk = (pieceGender, want = getGender()) => want === "any" || !pieceGender || pieceGender === want;
/** Keeps the rows a character of gender `want` can wear. A row says its gender through its game id (`game_id`) or `gender`; rows of unknown gender stay. */
export const wearableRows = (rows, want = getGender(), genderFor = (/** @type {any} */ r) => r.gender ?? genderOf(r.game_id)) => rows.filter((r) => genderOk(genderFor(r), want));
export const genderSelect = (id, value = getGender(), label = "Gender") => html`<label class="field"><span class="field__label">${label}</span><select id=${id} aria-label=${label}>${GENDERS.map(([v, l]) => html`<option value=${v} ?selected=${v === value}>${l}</option>`)}</select></label>`;
