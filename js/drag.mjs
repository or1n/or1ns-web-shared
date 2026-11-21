// Drag and drop for any app: reorder rows, and drop things from one list onto a target.
// Native HTML drag events (mouse) plus keyboard moves (Alt+↑/↓ on a focused row), so it is never mouse-only.
// Styles: components.css .is-dragging, .is-drop-before, .drop-zone, .drop-zone.is-over.
//
//   initReorder(tbody, { row: "tr[data-key]", key: "key", onMove: (id, beforeId) => … })
//   initDropZone(el, { type: "app/item", onDrop: (value) => … })
//   dragSource(el, type, value)           // makes el draggable, carrying value to drop zones of that type

const ROW_TYPE = "application/x-row-key";

export function dragSource(el, type, value) {
  el.draggable = true;
  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData(type, value);
    e.dataTransfer.setData("text/plain", value);
    e.dataTransfer.effectAllowed = "copyMove";
    el.classList.add("is-dragging");
  });
  el.addEventListener("dragend", () => el.classList.remove("is-dragging"));
}

/**
 * Rows inside `host` can be dragged above other rows. onMove(id, beforeId|null) gets the dragged row's key and the
 * key of the row it now sits before (null for the end). The host listens once; rows can be redrawn freely.
 */
export function initReorder(host, { row = "[data-key]", key = "key", onMove, enabled = () => true }) {
  let dragged = null;
  const rowOf = (t) => t?.closest?.(row);
  const clear = () => host.querySelectorAll(".is-drop-before, .is-drop-after").forEach((r) => r.classList.remove("is-drop-before", "is-drop-after"));
  host.addEventListener("dragstart", (e) => {
    const r = rowOf(e.target);
    if (!r || !enabled()) return;
    dragged = r.dataset[key];
    e.dataTransfer.setData(ROW_TYPE, dragged);
    e.dataTransfer.effectAllowed = "move";
    r.classList.add("is-dragging");
  });
  host.addEventListener("dragover", (e) => {
    const r = rowOf(e.target);
    if (!dragged || !r) return;
    e.preventDefault();
    clear();
    const after = e.clientY > r.getBoundingClientRect().top + r.offsetHeight / 2;
    r.classList.add(after ? "is-drop-after" : "is-drop-before");
  });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) clear(); });
  host.addEventListener("drop", (e) => {
    const r = rowOf(e.target);
    if (!dragged || !r) return;
    e.preventDefault();
    const after = r.classList.contains("is-drop-after");
    const rows = [...host.querySelectorAll(row)];
    const target = after ? rows[rows.indexOf(r) + 1] : r;
    const id = dragged;
    clear();
    if (target?.dataset[key] !== id) onMove(id, target ? target.dataset[key] : null);
  });
  host.addEventListener("dragend", () => {
    dragged = null;
    clear();
    host.querySelectorAll(".is-dragging").forEach((r) => r.classList.remove("is-dragging"));
  });
  // keyboard: Alt+Arrow moves the focused row one place
  host.addEventListener("keydown", (e) => {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown") || !enabled()) return;
    const r = rowOf(e.target);
    if (!r) return;
    e.preventDefault();
    const rows = [...host.querySelectorAll(row)];
    const i = rows.indexOf(r);
    const before = e.key === "ArrowUp" ? rows[i - 1] : rows[i + 2];
    if (e.key === "ArrowUp" && i === 0) return;
    if (e.key === "ArrowDown" && i === rows.length - 1) return;
    onMove(r.dataset[key], before ? before.dataset[key] : null);
  });
}

/** A target that accepts drags of one type (and plain text as a fallback). */
export function initDropZone(el, { type, onDrop }) {
  const accepts = (e) => [...e.dataTransfer.types].includes(type);
  el.addEventListener("dragenter", (e) => { if (accepts(e)) { e.preventDefault(); el.classList.add("is-over"); } });
  el.addEventListener("dragover", (e) => { if (accepts(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  el.addEventListener("dragleave", (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove("is-over"); });
  el.addEventListener("drop", (e) => {
    el.classList.remove("is-over");
    if (!accepts(e)) return;
    e.preventDefault();
    onDrop(e.dataTransfer.getData(type));
  });
}
