# Tray program (shared)

One Windows tray program for every suite. Each suite keeps its own settings in its own repo; this program and its look are shared.

| Suite | Settings | Installed as |
|---|---|---|
| MSClassic | `msclassic/apps/tray/config.json` ([or1ns-web-msclassic-tray](https://github.com/or1n/or1ns-web-msclassic-tray)) | `%LOCALAPPDATA%\Programs\MSClassicTray` |
| Personal | `personal/tray/config.json` ([or1ns-web-personal-tray](https://github.com/or1n/or1ns-web-personal-tray)) | `%LOCALAPPDATA%\Programs\PersonalTray` |

It starts and stops the suite's local servers, opens their pages in Chrome, restarts a server when its files change, and can start with Windows. The menu opens at the pointer and follows the Windows light or dark mode.

```powershell
.\publish.ps1                 # build and install both trays
.\publish.ps1 -Only personal  # build and install one; the other keeps running
.\publish.ps1 -BuildOnly      # build into dist\ only
```

Built with .NET 8, WinUI 3 and H.NotifyIcon; the menu is a native Windows popup menu (`NativeMenu.cs`).

## Supervision (one implementation for all three trays)
`ServerRunner.cs` supervises each server. It is the same code for MSClassic (8770), Personal (8780) and Monoframe (8790); the port comes from `shared/apps.json` (config.json is only the fallback).
- A watchdog checks every 5 s. A wanted server (you did not press Stop) whose port is closed is started again; quick deaths wait 2, 4, 8, 16, then 30 s; a minute of uptime resets the wait.
- A copy started by hand (port already open) is adopted and shown as "running (started elsewhere)"; when it ends the tray starts its own. Stop also ends such a node copy.
- Health: GET `/api/version` on the port; any HTTP answer counts as up. The tooltip shows the status; every server logs to `%LOCALAPPDATA%\<Label>Tray\logs\<id>.log` (rotated at 5 MB), including each start and exit.
- Menu: one switch per server (Start/Stop), Restart and View log per server, Open pages, Open all, Restart all, Start all, Stop all, Start with Windows (HKCU Run), data and logs folders, Quit. One instance per suite (mutex). `node.exe` is found on PATH, else in the usual install folders.
- Cause of the old bug: the tray only noticed a child exit and never started it again, and Start did nothing when the port answered.
