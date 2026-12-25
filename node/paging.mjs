// B3: paging for list routes. A caller asks for ?limit= (rows) and ?cursor= (where the last answer stopped); the answer says { items, total, next_cursor }.
// Caps: a client on this PC may ask for a lot (the apps are the owner's), anyone else for at most `maxRemote`. A byte budget stops a page early
// when the rows are big, so one request can never become a 15 MB answer; next_cursor then points at the first row that did not fit.
// The cursor is opaque to callers (base64url of the offset): stable as long as the list is stable, which is enough for these read-only lists.

export const cursorAt = (o) => enc(o);
const enc = (o) => Buffer.from(JSON.stringify({ o })).toString("base64url");
const dec = (c) => { try { const o = JSON.parse(Buffer.from(String(c), "base64url").toString("utf8")).o; return Number.isInteger(o) && o >= 0 ? o : 0; } catch { return 0; } };

/**
 * @param {URL} url
 * @param {{ loopback: boolean, defaultLimit?: number, maxLoopback?: number, maxRemote?: number }} o
 * @returns {{ limit: number, offset: number }}
 */
export function pageParams(url, { loopback, defaultLimit = 100, maxLoopback = 5000, maxRemote = 100 }) {
  const cap = loopback ? maxLoopback : maxRemote;
  const asked = Math.trunc(Number(url.searchParams.get("limit")));
  const limit = Math.max(1, Math.min(Number.isFinite(asked) && asked > 0 ? asked : Math.min(defaultLimit, cap), cap));
  const offset = url.searchParams.has("cursor") ? dec(url.searchParams.get("cursor")) : Math.max(0, Math.trunc(Number(url.searchParams.get("offset"))) || 0);
  return { limit, offset };
}

/**
 * Cuts one page out of rows (an array, or an async function (offset, limit) => rows for lazy rows).
 * @param {any[]} rows @param {{ limit: number, offset: number }} p @param {{ budgetBytes?: number, shape?: (row: any) => any }} [o]
 * @returns {{ items: any[], total: number, next_cursor: string | null }}
 */
export function pageOf(rows, { limit, offset }, { budgetBytes = Infinity, shape = (/** @type {any} */ r) => r } = {}) {
  const items = []; let bytes = 2, i = offset;
  for (; i < rows.length && items.length < limit; i++) {
    const row = shape(rows[i]), n = budgetBytes === Infinity ? 0 : JSON.stringify(row).length + 1;
    if (items.length && bytes + n > budgetBytes) break;   // always at least one row, so a huge row cannot stall the paging
    items.push(row); bytes += n;
  }
  return { items, total: rows.length, next_cursor: i < rows.length ? enc(i) : null };
}

/**
 * The one call a list route makes: reads ?limit= ?cursor= ?fields=, projects each row to the declared fields that were asked for
 * (none asked = all declared; `key` is always kept), and cuts one page within the byte budget.
 * Row fields outside `declared` never leave, even when asked for.
 * @param {any[]} rows @param {URL} url
 * @param {{ loopback: boolean, declared: string[], key?: string, defaultLimit?: number, maxLoopback?: number, maxRemote?: number, budgetLoopback?: number, budgetRemote?: number }} o
 * @returns {{ items: any[], total: number, next_cursor: string | null }}
 */
export function paged(rows, url, { loopback, declared, key = "id", defaultLimit = 100, maxLoopback = 5000, maxRemote = 100, budgetLoopback = 4 * 1024 * 1024, budgetRemote = 256 * 1024 }) {
  const asked = String(url.searchParams.get("fields") || "").split(",").map((s) => s.trim()).filter((f) => declared.includes(f));
  const use = asked.length ? [...new Set(declared.includes(key) ? [key, ...asked] : asked)] : declared;
  const shape = (r) => { const o = {}; for (const f of use) if (f in r) o[f] = r[f]; return o; };   // only the rows of this page are projected
  return pageOf(rows, pageParams(url, { loopback, defaultLimit, maxLoopback, maxRemote }), { budgetBytes: loopback ? budgetLoopback : budgetRemote, shape });
}
