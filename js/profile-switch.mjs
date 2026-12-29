// The one profile of the suite, in the header: your own or the example. Every app follows it, so their own profile
// pickers are hidden (design/components.css, html[data-global-profile]). Logging in will take this place later.
import { html, fresh } from "./view.mjs";

/** The address without the one-off ?profile= (and the ?box= that belongs to it). */
export function withoutProfile(href) {
  const u = new URL(href);
  u.searchParams.delete("profile"); u.searchParams.delete("box");
  return u.href;
}

export async function mountProfileSwitch(host, { fetchFn = fetch } = {}) {
  if (!host || host.querySelector("[data-suite-profile]")) return;
  const r = await fetchFn("/api/active-profile");
  if (!r.ok) return;
  const s = await r.json();
  if (!s.own) return;   // no data of your own yet: there is nothing to choose
  const asked = new URLSearchParams(location.search).get("profile");
  if (asked && asked !== s.active) return location.replace(withoutProfile(location.href));
  document.documentElement.dataset.globalProfile = s.active;
  const box = document.createElement("label");
  box.className = "cluster"; box.dataset.suiteProfile = "";
  const nl = document.documentElement.lang.startsWith("nl"), title = nl ? "Profiel" : "Profile";
  const change = async (e) => {
    const res = await fetchFn("/api/active-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: e.target.value }) });
    if (res.ok) location.replace(withoutProfile(location.href));
  };
  fresh(html`<span class="muted small">${title}</span><select class="select" aria-label=${title} @change=${change}>${[s.own, s.demo].map((n) => html`<option value=${n} ?selected=${n === s.active}>${n}</option>`)}</select>`, box);
  host.prepend(box);
}
