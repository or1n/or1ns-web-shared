// Caps the share of the thread that an expensive, repeatable job may take, and gives the turn to whoever has waited longest.
/**
 * share: part of the time the jobs may use (0.25 = a quarter). burstMs: most unused time that can be saved up.
 * Call pass() at the start of each round of asking: an asker that did not ask during a whole round loses its place in the queue.
 */
export function createWorkBudget({ share = 0.25, burstMs = 50, now = () => performance.now() } = {}) {
  let credit = burstMs, at = now(), round = 0;
  const waiting = new Map();   // key -> { since (place in the queue), asked (round it last asked in) }
  const refill = () => { const t = now(); credit = Math.min(burstMs, credit + (t - at) * share); at = t; };
  let place = 0;
  return {
    pass() { round++; for (const [k, w] of waiting) if (w.asked < round - 1) waiting.delete(k); },
    /** Runs job() when there is time left and it is key's turn: { ran, value }. urgent runs at once; its time is still paid for. */
    run(key, job, { urgent = false } = {}) {
      refill();
      let mine = waiting.get(key);
      if (!mine) waiting.set(key, mine = { since: ++place, asked: round }); else mine.asked = round;
      if (!urgent && (credit <= 0 || [...waiting.values()].some((w) => w.since < mine.since))) return { ran: false, value: undefined };
      waiting.delete(key);
      const t0 = now();
      try { return { ran: true, value: job() }; }
      finally { const t = now(); credit -= t - t0; credit = Math.min(burstMs, credit + (t - t0) * share); at = t; }
    },
  };
}
