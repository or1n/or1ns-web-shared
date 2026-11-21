// In-page dialogs that replace the browser's confirm() and prompt().
// Why: confirm() and prompt() block the page, cannot be styled, and some embedded browsers suppress them
// (the click then silently does nothing). A <dialog> works everywhere, keeps focus inside, and closes with Esc.
// The OK button comes first in the form, so Enter in the text box means OK; CSS shows it on the right.
import { esc } from "./kit.mjs";

let host = null;

function dialogEl() {
  if (host) return host;
  host = document.createElement("dialog");
  host.className = "ask";
  document.body.appendChild(host);
  return host;
}

/**
 * Shows a dialog and resolves when it closes.
 *   ask({ title, text?, list?, note?, ok?, cancel?, tone?, input?: { label, value, placeholder, type }, check?: { label, checked } })
 * Resolves to true/false for a question, the typed text / null for an input, or { checked } / false with a check box.
 * `text`, `list` (an array of lines), `note` and `html` (trusted markup made by the app) fill the body.
 */
export function ask({ title, text = "", list = [], note = "", ok = "OK", cancel = "Cancel", tone = "primary", input = null, check = null, html = "", wide = false }) {
  const d = dialogEl();
  d.classList.toggle("ask--wide", !!wide); // wide: room for a chart or a table
  const items = list.length ? `<ul class="ask__list">${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "";
  const field = input
    ? `<label class="field"><span class="field__label">${esc(input.label || "")}</span>
         <input class="input" name="value" type="${esc(input.type || "text")}" value="${esc(input.value || "")}" placeholder="${esc(input.placeholder || "")}" autocomplete="off"></label>`
    : "";
  const box = check ? `<label class="check ask__check"><input type="checkbox" name="check"${check.checked ? " checked" : ""}> ${esc(check.label)}</label>` : "";
  d.innerHTML = `
    <form method="dialog" class="ask__form">
      <h2 class="ask__title">${esc(title)}</h2>
      ${text ? `<p class="ask__text">${esc(text)}</p>` : ""}
      ${items}${html}${field}${box}
      ${note ? `<p class="ask__note">${esc(note)}</p>` : ""}
      <div class="ask__actions">
        <button class="btn btn--${esc(tone)}" value="ok" type="submit" data-ok>${esc(ok)}</button>
        <button class="btn btn--ghost" value="cancel" type="submit">${esc(cancel)}</button>
      </div>
    </form>`;
  return new Promise((resolve) => {
    // The answer is read when the form is sent (OK, Cancel, Enter) or the dialog is cancelled (Esc), whichever comes
    // first: some browsers fire "close" late (or not at all for a page that is not shown), the form's submit never.
    let settled = false;
    const finish = (yes) => {
      if (settled) return;
      settled = true;
      d.removeEventListener("close", onClose);
      d.removeEventListener("cancel", onCancel);
      if (input) resolve(yes ? d.querySelector("input[name=value]").value : null);
      else if (check) resolve(yes ? { checked: d.querySelector("input[name=check]").checked } : false);
      else resolve(yes);
    };
    const onClose = () => finish(d.returnValue === "ok");
    const onCancel = () => finish(false);
    d.querySelector("form").addEventListener("submit", (e) => finish((e.submitter?.value || "ok") === "ok"));
    d.returnValue = "";
    d.addEventListener("close", onClose);
    d.addEventListener("cancel", onCancel);
    d.showModal();
    (d.querySelector("input[name=value]") || d.querySelector("[data-ok]")).focus();
  });
}
