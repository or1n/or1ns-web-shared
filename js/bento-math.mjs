// Block layout maths for bento-layout.mjs: order, width and moves, with no page needed (tested in bento-layout.test.mjs).

/** Pure layout maths (tested): apply an order and spans to a list of block ids, respecting limits. */
export function arrange(ids, saved = {}, { cols = 3, limits = {} } = {}) {
  // a block new since the order was saved goes where the page puts it (after the block before it), not at the very end
  const known = new Set(ids), order = (saved.order || []).filter((i) => known.has(i));
  ids.forEach((id, k) => { if (order.includes(id)) return; const prev = ids.slice(0, k).reverse().find((p) => order.includes(p)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, id); });
  const span = {};
  for (const id of ids) {
    const lim = limits[id] || {}, min = Math.max(1, Math.min(cols, lim.min || 1)), max = Math.max(min, Math.min(cols, lim.max || cols));
    const want = Number(saved.span?.[id]) || lim.def || min;
    span[id] = Math.max(min, Math.min(max, Math.round(want)));
  }
  return { order, span };
}
export const move = (order, id, delta) => { const i = order.indexOf(id), j = Math.max(0, Math.min(order.length - 1, i + delta)); if (i < 0 || i === j) return order; const o = [...order]; o.splice(i, 1); o.splice(j, 0, id); return o; };
export const resize = (span, id, delta, { cols = 3, limits = {} } = {}) => { const lim = limits[id] || {}, min = Math.max(1, lim.min || 1), max = Math.min(cols, lim.max || cols); return { ...span, [id]: Math.max(min, Math.min(max, (span[id] || min) + delta)) }; };
/** The CSS order of every child of the grid, in page order (`kids`: a block's id, null for anything else). What is not a block keeps its own place
 *  in the page; the blocks fill the block places in the saved order. Without this a wrapper (a two-column row) jumps above every ordered block. */
export function places(kids, order) {
  const known = new Set(kids.filter((k) => k !== null)), queue = order.filter((id) => known.has(id));
  let next = 0;
  const at = new Map();
  kids.forEach((k, i) => { if (k !== null) at.set(queue[next++], i); });
  return kids.map((k, i) => (k === null ? i : at.get(k) ?? i));
}
