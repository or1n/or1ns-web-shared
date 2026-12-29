// Which suite this process serves. The same app code runs as more than one suite (Planner, Finance, Documents ... for yourself and for a
// business), each with its own data folder, port and features. The suite's own server sets SUITE_INSTANCE before it loads any app; unset
// means "personal". Apps ask here and never name a data folder or a port themselves (instance.test.mjs checks that).
import { join } from "node:path";
import { readLocalRoot, suiteRoot, userDataDir } from "./userdir.mjs";
import { suitePort } from "./suites.mjs";

/** folder: below the user data root. features: what only this kind of suite shows. */
export const INSTANCES = Object.freeze({
  personal: Object.freeze({ folder: "PersonalSuite", features: Object.freeze(["payslips", "letters", "employer", "fuel", "yearTax", "lookup"]) }),
  mono: Object.freeze({ folder: "Monoframe", features: Object.freeze(["invoices", "books", "dossiers", "deadlines", "studioProfile"]) }),
});

export function instance() {
  const id = process.env.SUITE_INSTANCE || "personal";
  if (!Object.hasOwn(INSTANCES, id)) throw new Error(`unknown suite instance "${id}"`);
  return { id, ...INSTANCES[id] };
}

export const hasFeature = (name) => instance().features.includes(name);

/** The folder of this suite's data; nothing of another suite lies below it. */
export const dataRoot = () => suiteRoot(instance().folder);

/** Where this suite looks for folders of saved files (document inbox, saved letters). Personal: the user data root, as it always was.
 *  Every other suite: only its own folder, so it can never read a personal inbox. */
export const sourceRoot = () => (instance().id === "personal" ? readLocalRoot() : dataRoot());
/** The suite folder's name below sourceRoot(): "" when sourceRoot() is that folder itself. */
export const sourcePrefix = () => (instance().id === "personal" ? instance().folder : "");
/** An environment setting that points at personal folders: only the personal suite obeys it. */
export const personalEnv = (name) => (instance().id === "personal" ? process.env[name] : undefined);

/** One app's data folder in this suite. legacy (an old folder to copy from once) is personal data and is never taken by another suite.
 * @param {string} app @param {{ legacy?: string | string[] }} [o] */
export function appData(app, { legacy } = {}) {
  const { id, folder } = instance();
  return userDataDir({ suite: folder, app, ...(id === "personal" && legacy ? { legacy } : {}) });
}

/** What storageRoutes and startMirror need. */
export const appStore = (app, dir) => ({ suite: instance().folder, app, dir });

/** The folder of another app's data in this suite (read only by convention). */
export const appFolder = (app) => join(dataRoot(), app);

/** The port of this suite's server. */
export const instancePort = () => Number(process.env.SUITE_PORT || process.env.PORT) || suitePort(instance().id);
