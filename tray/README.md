# MSClassic and Personal tray (WinUI 3)

One taskbar icon per suite (`--suite msclassic` or `--suite personal`) that starts and stops the local app servers, opens their pages, restarts a server when its files change, and can start with Windows. It reads the same config files as the PowerShell tray (`..\tray\config.json`, `config.personal.json`), so both stay in step.

- **Built with** C# / .NET 8, WinUI 3 (Windows App SDK 1.6, unpackaged, self-contained) and H.NotifyIcon for the notification-area icon.
- **Windows 11:** the menu is a native WinUI `MenuFlyout`, so it follows light/dark, the accent colour, rounded corners and the system backdrop by itself; it rebuilds when `UISettings.ColorValuesChanged` fires.
- **No licence, no virus flag:** plain unpackaged exe, no packer, no code injection, no dynamic code; logs and settings are in `%LOCALAPPDATA%\<Suite>Tray`. A Microsoft SmartScreen "unknown publisher" prompt can still appear on first run of any unsigned download; that disappears with a code-signing certificate or when it is installed through winget/Store.
- **Run from source:** `dotnet run -c Release -p:Platform=x64 -- --suite personal`
- **Build and install:** `.\publish.ps1` (build) or `.\publish.ps1 -Install` (Program Files plus Start menu shortcuts).
- **winget:** winget installs from a published installer URL with a manifest. Publish `dist` as a zip or an installer in a GitHub release, then `winget install --manifest <folder>` for a local test, or submit the manifest to the winget-pkgs repository for `winget install or1n.MSClassicTray`. MSIX packaging needs a certificate you trust (a self-signed one works for your own PC).
- **Status:** builds and starts all four personal servers and stops them again. The icon and menu were not looked at on screen in the session that wrote it: open it once and check the menu.
