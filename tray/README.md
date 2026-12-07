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
