// Opens a program in its own visible console window on Windows, with a title, and optionally waits until it ends.
// Why not spawn({ detached: true })? On Windows that starts the child with no console at all (DETACHED_PROCESS),
// so console programs such as PowerShell exit at once. `start` creates a real new window instead.
import { spawn } from "node:child_process";

/**
 * openWindow("App Inventory scan", "powershell.exe", ["-File", "x.ps1"], { wait: true, env })
 * Returns the child process of cmd.exe; with wait: true, its "close" event fires when the window's program ends.
 * A failure to start (no cmd.exe) is reported through onError and never crashes the caller.
 */
/** @param {string} title @param {string} command @param {string[]} [args] @param {{ wait?: boolean, env?: NodeJS.ProcessEnv, onError?: (e: Error) => void }} [o] */
export function openWindow(title, command, args = [], { wait = false, env = process.env, onError } = {}) {
  const safeTitle = String(title).replace(/["^&|<>%]/g, "").slice(0, 80) || "Job";
  const startArgs = ["/d", "/c", "start", safeTitle, ...(wait ? ["/wait"] : []), command, ...args];
  const child = spawn("cmd.exe", startArgs, { env, windowsHide: true, stdio: "ignore" });
  child.on("error", (err) => (onError ? onError(err) : console.error(`Could not open the window "${safeTitle}": ${err.message}`)));
  return child;
}
