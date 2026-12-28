using H.NotifyIcon;
using H.NotifyIcon.Core;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Win32;
using System.Diagnostics;
using Windows.UI.ViewManagement;

namespace MscTray;

/// <summary>The tray icon and its menu. The menu is a WinUI MenuFlyout, so it follows the Windows theme, accent and rounded corners by itself.</summary>
public sealed class TrayHost : IDisposable
{
    readonly TrayConfig cfg; readonly List<ServerRunner> runners = new(); readonly TaskbarIcon icon; readonly UISettings ui = new();
    readonly string logDir; readonly DispatcherQueueWrapper ui2;
    readonly List<ToggleMenuFlyoutItem> toggles = new();   // the server switches: their checkmarks follow the servers without rebuilding the menu
    sealed record DispatcherQueueWrapper(Microsoft.UI.Dispatching.DispatcherQueue Q);

    readonly IntPtr owner; MenuFlyout? menu; System.Threading.Timer? tick;
    readonly Action restartTray; PortDialog? portDialog;
    public TrayHost(TrayConfig cfg, IntPtr owner, Action restartTray)
    {
        this.cfg = cfg; this.owner = owner; this.restartTray = restartTray;
        logDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), $"{cfg.Label}Tray", "logs");
        ui2 = new DispatcherQueueWrapper(Microsoft.UI.Dispatching.DispatcherQueue.GetForCurrentThread());
        foreach (var s in cfg.Servers) { var r = new ServerRunner(s, cfg.Root, logDir); r.Changed += () => ui2.Q.TryEnqueue(Refresh); runners.Add(r); }
        // No library menu: a left or right click shows our own native menu exactly at the pointer (NativeMenu.cs)
        var show = new Cmd(() => { if (menu != null) NativeMenu.Show(owner, menu); });
        icon = new TaskbarIcon { ToolTipText = cfg.Label, NoLeftClickDelay = true, LeftClickCommand = show, RightClickCommand = show };
        var ico = Path.Combine(AppContext.BaseDirectory, "Assets", cfg.Suite + ".ico");   // msclassic.ico, personal.ico, monoframe.ico
        if (File.Exists(ico)) icon.Icon = new System.Drawing.Icon(ico);
        ApplyMenuTheme(); menu = BuildMenu();
        icon.ForceCreate();
        ui.ColorValuesChanged += (_, _) => ui2.Q.TryEnqueue(() => { ApplyMenuTheme(); menu = BuildMenu(); });    // theme changed in Windows: dark or light menus
        Refresh();
        foreach (var r in runners) _ = Task.Run(() => r.Start());   // always: Start also adopts a copy that already listens, and the watchdog restarts it when it ends
        tick = new System.Threading.Timer(_ => ui2.Q.TryEnqueue(Refresh), null, 5000, 5000);
    }

    // The menu is shown as a native Windows popup menu (PopupMenu mode: at the cursor, on the monitor you clicked). That menu runs each item's
    // Command, never its Click event, so every action is a Command (with Click the "Open" items did nothing).
    sealed class Cmd(Action run) : System.Windows.Input.ICommand
    {
        public event EventHandler? CanExecuteChanged { add { } remove { } }
        public bool CanExecute(object? p) => true;
        public void Execute(object? p) { try { run(); } catch { /* logged by the action itself */ } }
    }
    static MenuFlyoutItem Item(string text, Symbol sym, Action run) => new() { Text = text, Icon = new SymbolIcon(sym), Command = new Cmd(run) };

    MenuFlyout BuildMenu()
    {
        var m = new MenuFlyout(); toggles.Clear();
        m.MenuFlyoutPresenterStyle = new Style(typeof(MenuFlyoutPresenter)) { Setters = { new Setter(FrameworkElement.RequestedThemeProperty, IsDark() ? ElementTheme.Dark : ElementTheme.Light) } };
        m.Items.Add(new MenuFlyoutItem { Text = $"{cfg.Label} apps", IsEnabled = false });
        m.Items.Add(new MenuFlyoutSeparator());
        foreach (var r in runners)
        {
            var rr = r;
            var t = new ToggleMenuFlyoutItem { Text = SwitchText(r), IsChecked = r.Wanted, Tag = r, Command = new Cmd(() => _ = Task.Run(() => { if (rr.Wanted) rr.Stop(); else rr.Start(); })) };
            toggles.Add(t); m.Items.Add(t);
        }
        foreach (var r in runners) { var rr2 = r; m.Items.Add(Item($"Restart {r.Name}", Symbol.Refresh, () => _ = Task.Run(() => rr2.Restart()))); m.Items.Add(Item($"View {r.Name} log", Symbol.Document, () => ViewLog(rr2.LogFile))); }
        m.Items.Add(new MenuFlyoutSeparator());
        foreach (var r in runners.Where(x => x.OpenUrl != null)) { var u = r.OpenUrl!; m.Items.Add(Item($"Open {r.Name}", Symbol.World, () => Open(u))); }
        foreach (var p in cfg.Pages) { var u = p.Url; m.Items.Add(Item($"Open {p.Name}", Symbol.World, () => Open(u))); }
        m.Items.Add(new MenuFlyoutSeparator());
        m.Items.Add(Item("Open all pages", Symbol.World, () => { foreach (var u in runners.Where(x => x.OpenUrl != null).Select(x => x.OpenUrl!).Concat(cfg.Pages.Select(p => p.Url)).Distinct(StringComparer.OrdinalIgnoreCase)) Open(u); }));
        m.Items.Add(Item("Restart all", Symbol.Refresh, () => _ = Task.Run(() => runners.ForEach(r => r.Restart()))));
        m.Items.Add(Item("Start all", Symbol.Play, () => _ = Task.Run(() => runners.ForEach(r => r.Start()))));
        m.Items.Add(Item("Stop all", Symbol.Stop, () => _ = Task.Run(() => runners.ForEach(r => r.Stop()))));
        ToggleMenuFlyoutItem? auto = null;
        auto = new ToggleMenuFlyoutItem { Text = "Start with Windows", IsChecked = AutoStart, Command = new Cmd(() => { AutoStart = !AutoStart; if (auto != null) auto.IsChecked = AutoStart; }) };
        m.Items.Add(auto);
        if (cfg.WebApps.Length > 0 && runners.Count > 0) m.Items.Add(Item($"Port: {runners[0].Port} (change...)", Symbol.Setting, ChangePort));
        m.Items.Add(Item("Open my data folder", Symbol.Folder, () => {
            // userdata sits next to web-apps: walk up from the settings folder until it is found
            var name = cfg.Suite == "personal" ? "PersonalSuite" : cfg.Suite is "monoframe" or "mono" ? "Monoframe" : "MSClassicSuite";
            var dir = new DirectoryInfo(cfg.Root); while (dir != null && !Directory.Exists(Path.Combine(dir.FullName, "userdata"))) dir = dir.Parent;
            var d = Path.Combine(dir?.FullName ?? cfg.Root, "userdata", name); Directory.CreateDirectory(d); Open(d); }));
        m.Items.Add(Item("Open logs folder", Symbol.Folder, () => { Directory.CreateDirectory(logDir); Open(logDir); }));
        m.Items.Add(Item("Report bug", Symbol.Flag, () => Open("https://github.com/or1n/" + (cfg.Suite == "personal" ? "or1ns-web-personal-tray" : cfg.Suite == "monoframe" ? "or1ns-web-monoframe" : cfg.Suite == "mono" ? "or1ns-web-mono-backoffice" : "or1ns-web-msclassic-tray") + "/issues/new?labels=bug")));
        m.Items.Add(new MenuFlyoutSeparator());
        m.Items.Add(Item("Quit", Symbol.Cancel, () => { Dispose(); Application.Current.Exit(); }));
        return m;
    }

    // Saving a new port ends this tray's servers (on the old port) and starts the tray again, which reads the new one.
    void ChangePort()
    {
        if (portDialog != null) { portDialog.Activate(); return; }
        portDialog = new PortDialog(cfg, runners[0].Port, IsDark(), port =>
        {
            Ports.Save(cfg.WebApps, cfg.Suite, port);
            foreach (var r in runners) r.Stop();
            restartTray();
        });
        portDialog.Closed += (_, _) => portDialog = null;
        portDialog.Activate();
    }

    // Native popup menus follow the app's dark mode only when the process opts in (uxtheme SetPreferredAppMode, ordinal 135; FlushMenuThemes, 136).
    [System.Runtime.InteropServices.DllImport("uxtheme.dll", EntryPoint = "#135")] static extern int SetPreferredAppMode(int mode);
    [System.Runtime.InteropServices.DllImport("uxtheme.dll", EntryPoint = "#136")] static extern void FlushMenuThemes();
    void ApplyMenuTheme() { try { SetPreferredAppMode(IsDark() ? 2 : 3); FlushMenuThemes(); } catch { /* older Windows: light menus */ } }

    static string SwitchText(ServerRunner r) => $"{r.Name}  ·  port {r.Port}  ·  {(!r.Wanted ? "stopped" : r.Running ? "running" : "restarting")}";

    void Refresh()
    {
        var running = runners.Count(r => r.Running);
        var tip = runners.Count == 1 ? $"{cfg.Label}: {runners[0].Status}" : $"{cfg.Label}: {running} of {runners.Count} running";
        var err = runners.FirstOrDefault(r => r.LastError != null);
        if (err != null) tip += $"\n{err.Name}: {err.LastError}";
        icon.ToolTipText = tip.Length > 127 ? tip[..127] : tip;   // Windows limit for a tray tooltip
        foreach (var t in toggles) if (t.Tag is ServerRunner rr) { t.IsChecked = rr.Wanted; t.Text = SwitchText(rr); }
    }

    // Follows Windows' own app theme (Settings > Personalization > Colors > Choose your mode).
    bool IsDark()
    {
        try
        {
            using var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
            if (k?.GetValue("AppsUseLightTheme") is int light) return light == 0;
        }
        catch { /* fall back to the colour check below */ }
        try { var c = ui.GetColorValue(UIColorType.Background); return (5 * c.G + 2 * c.R + c.B) < 8 * 128; } catch { return true; }
    }

    // Chrome is used for web pages when it is installed; otherwise the default browser.
    static string? FindChrome()
    {
        foreach (var p in new[] {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe") })
            if (File.Exists(p)) return p;
        return null;
    }
    // Opens a page in the default browser (or a folder): through cmd start, which also works when the tray runs without a window; failures go to the log.
    void Open(string target)
    {
        try
        {
            if (Directory.Exists(target)) Process.Start(new ProcessStartInfo("explorer.exe", "\"" + target + "\"") { UseShellExecute = true });
            else if (target.StartsWith("http", StringComparison.OrdinalIgnoreCase) && FindChrome() is string chrome)
                Process.Start(new ProcessStartInfo(chrome, "\"" + target + "\"") { UseShellExecute = true });
            else Process.Start(new ProcessStartInfo("cmd.exe", "/c start \"\" \"" + target + "\"") { CreateNoWindow = true, UseShellExecute = false });
        }
        catch (Exception e) { try { Directory.CreateDirectory(logDir); File.AppendAllText(Path.Combine(logDir, "tray.log"), $"{DateTime.Now:HH:mm:ss} could not open {target}: {e.Message}{Environment.NewLine}"); } catch { /* log is best effort */ } }
    }

    void ViewLog(string file) { try { if (File.Exists(file)) Process.Start(new ProcessStartInfo("notepad.exe", "\"" + file + "\"") { UseShellExecute = true }); else Open(logDir); } catch { /* best effort */ } }

    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    string RunName => $"{cfg.Label}Tray";
    bool AutoStart
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue(RunName) != null; }
        set { using var k = Registry.CurrentUser.OpenSubKey(RunKey, true)!; if (value) k.SetValue(RunName, $"\"{Environment.ProcessPath}\" --suite {cfg.Suite}"); else k.DeleteValue(RunName, false); }
    }

    public void Dispose() { tick?.Dispose(); foreach (var r in runners) r.Dispose(); icon.Dispose(); }
}
