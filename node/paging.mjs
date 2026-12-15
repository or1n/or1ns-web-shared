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
 * @param {any[]} rows @param {{ limit: number, offset: number }} p @param {{ budgetBytes?: number }} [o]
 * @returns {{ items: any[], total: number, next_cursor: string | null }}
 */
export function pageOf(rows, { limit, offset }, { budgetBytes = Infinity } = {}) {
  const items = []; let bytes = 2, i = offset;
  for (; i < rows.length && items.length < limit; i++) {
    const n = budgetBytes === Infinity ? 0 : JSON.stringify(rows[i]).length + 1;
    if (items.length && bytes + n > budgetBytes) break;   // always at least one row, so a huge row cannot stall the paging
    items.push(rows[i]); bytes += n;
  }
  return { items, total: rows.length, next_cursor: i < rows.length ? enc(i) : null };
}
