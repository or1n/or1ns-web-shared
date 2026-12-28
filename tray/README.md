# Tray program (shared)

One Windows tray program for every suite. Each suite keeps its own settings in its own repo; this program and its look are shared.

| Suite | Settings | Installed as |
|---|---|---|
| MSClassic | `msclassic/apps/tray/config.json` ([or1ns-web-msclassic-tray](https://github.com/or1n/or1ns-web-msclassic-tray)) | `%LOCALAPPDATA%\Programs\MSClassicTray` |
| Personal | `personal/tray/config.json` ([or1ns-web-personal-tray](https://github.com/or1n/or1ns-web-personal-tray)) | `%LOCALAPPDATA%\Programs\PersonalTray` |
| Monoframe | `monoframe/tray/config.json` ([or1ns-web-monoframe](https://github.com/or1n/or1ns-web-monoframe)) | `%LOCALAPPDATA%\Programs\MonoframeTray` |

It starts and stops the suite's local servers, opens their pages in Chrome, restarts a server when its files change, and can start with Windows. The menu opens at the pointer and follows the Windows light or dark mode.

```powershell
.\publish.ps1                 # build and install all three trays
.\publish.ps1 -Only personal  # build and install one; the others keep running
.\publish.ps1 -BuildOnly      # build into dist\ only
```

Built with .NET 10, WinUI 3 and H.NotifyIcon; the menu is a native Windows popup menu (`NativeMenu.cs`).

## Supervision (one implementation for all three trays)
`ServerRunner.cs` supervises each server. It is the same code for MSClassic, Personal and Monoframe; the port comes from your `ports.json`, else `shared/apps.json` (config.json is only the fallback).

Default ports are in `shared/apps.json`. A different port can be set from the tray menu "Port: ... (change...)" and is saved as `ports.json` in the user data folder. The Chrome extension only reaches the hub on the default port unless its `manifest.json` entries are edited; other trays need a restart after a change.

- The tray passes `PORT` to each server, and its node processes sit in a kill-on-close job, so they end with the tray.
- A watchdog checks every 5 s. A wanted server (you did not press Stop) whose port is closed is started again; quick deaths wait 2, 4, 8, 16, then 30 s; a minute of uptime resets the wait.
- A copy started by hand (port already open) is adopted and shown as "running (started elsewhere)"; when it ends the tray starts its own. Stop also ends such a node copy.
- Health: GET `/__health` on the port; any HTTP answer counts as up. The tooltip shows the status; every server logs to `%LOCALAPPDATA%\<Label>Tray\logs\<id>.log` (rotated at 5 MB), including each start and exit.
- Menu: one switch per server (Start/Stop), Restart and View log per server, Open pages, Open all, Restart all, Start all, Stop all, Start with Windows (HKCU Run), data and logs folders, Quit. One instance per suite (mutex). `node.exe` is found on PATH, else in the usual install folders.
- Cause of the old bug: the tray only noticed a child exit and never started it again, and Start did nothing when the port answered.

## When a change restarts a server
Only server code restarts it (`RestartRules.cs`). A changed file counts when it ends in `.mjs`, `.js`, `.cjs` or `.json` and matches none of the built-in ignore globs (a `restartIgnore` key in `config.json` replaces them) nor the server's `clientOnly` globs (page scripts that no server code imports). A `watch` entry that names a single file always restarts, whatever the globs say. Default ignores: `*.test.mjs`/`*.test.js`/`tests/`, `web/` (served from disk), `docs/`, `data/`, `logs/`, `dist/`, `bin/`, `obj/`, `node_modules/`, `.git/`, `*.md`, images, `*.css`, `*.html`, logs, temp and `*.db*`. Globs: `**` any folders, `*` inside a name, `?` one character; a pattern without a leading `/` matches at any depth. Add to `clientOnly` per suite; `shared/node/**`, `lib/`, `routes-*.mjs`, `formulas/` and `server.mjs` are not ignored.
- Bursts are coalesced (`ChangeBurst`): the restart waits for 3 s without a change, at most 30 s after the first one. The log line names the first file, the number of changes coalesced and the last file.
- Test: `node --test shared/tray/tray-config.test.mjs` compiles `RestartRules.cs` with `pwsh` and checks that every server import is watched and restarts the suite.

## How it is built

<img src="docs/diagrams/how-it-works.svg" width="900" alt="How the tray program, the suite server and the pages fit together">
