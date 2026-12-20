// One-line request progress for hub calls: shows the page loader and counts each request as it finishes.
//
//   import { withLoader } from "/shared/js/hub-progress.mjs";
//   const [items, prices] = await withLoader("Loading catalog", [
//     ["items", (hub) => hub.hubAll("/api/items")],
//     ["prices", (hub) => hub.hub("/api/prices/list")],
//   ]);
import * as hubApi from "./hub.mjs";
import { startLoad } from "./loader.mjs";

/**
 * @param {string} label
 * @param {Array<[string, (hub: typeof hubApi) => Promise<any>]>} jobs [what, run] pairs, run in parallel
 */
export async function withLoader(label, jobs) {
  const load = startLoad({ label });
  const total = jobs.length;
  let finished = 0;
  const pending = new Set(jobs.map(([w]) => w));
  load.step(`${label} (0 of ${total} requests)`, 0, total, `Hub is answering: ${jobs.map(([w]) => w).join(", ")}`);
  try {
    const out = await Promise.all(jobs.map(([what, run]) => run(hubApi).then((v) => {
      finished++;
      pending.delete(what);
      load.step(`${label}: read ${what} (${finished} of ${total} requests)`, finished, total, pending.size ? `Hub is still answering: ${[...pending].join(", ")}` : "Hub answered every request");
      return v;
    })));
    load.done();
    return out;
  } catch (err) {
    load.fail(err);
    throw err;
  }
}
