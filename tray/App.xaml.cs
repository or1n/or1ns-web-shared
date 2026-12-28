using Microsoft.UI.Xaml;

namespace MscTray;

public partial class App : Application
{
#if PERSONAL_TRAY
    const string DefaultSuite = "personal";   // PersonalTray.exe: only the personal apps
#elif MONOFRAME_TRAY
    const string DefaultSuite = "monoframe";  // MonoframeTray.exe: only the Monoframe site
#elif MONO_TRAY
    const string DefaultSuite = "mono";       // MonoBackofficeTray.exe: only the private business apps
#else
    const string DefaultSuite = "msclassic";  // MSClassicTray.exe: only the MSClassic apps
#endif
    TrayHost? host; Mutex? single; Window? anchor;
    public App() { InitializeComponent(); UnhandledException += (_, e) => { try { var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MSClassicTrayErrors"); Directory.CreateDirectory(d); File.AppendAllText(Path.Combine(d, "errors.log"), DateTime.Now + " " + e.Exception + Environment.NewLine); } catch { } e.Handled = true; }; }

    protected override void OnLaunched(LaunchActivatedEventArgs args)
    {
        var argv = Environment.GetCommandLineArgs();
        var suite = argv.SkipWhile(a => a != "--suite").Skip(1).FirstOrDefault() ?? DefaultSuite;
        single = new Mutex(true, $"Local\\MSClassicTrayWinUI.{suite}", out var created);
        if (!created) { Exit(); return; }                        // already running: one icon per suite
        DispatcherShutdownMode = Microsoft.UI.Xaml.DispatcherShutdownMode.OnExplicitShutdown;   // closing the port dialog must not end the tray
        try
        {
            var cfg = TrayConfig.Load(suite);
            // WinUI needs a window to live in; this one is never shown (Windows 11 Mica shows on the menu itself)
            anchor = new Window { Title = $"{cfg.Label} tray" };
            host = new TrayHost(cfg, WinRT.Interop.WindowNative.GetWindowHandle(anchor), () => Restart(suite));
        }
        catch (Exception e)
        {
            // without this the process stayed alive with no icon, holding the mutex
            MessageBoxW(IntPtr.Zero, $"The {suite} tray could not start.\n\n{e.Message}", "Tray", 0x10);
            Exit();
        }
    }

    /// <summary>A new copy of this tray takes over; the one-per-suite mutex is let go first, or the copy would end at once.</summary>
    void Restart(string suite)
    {
        host?.Dispose(); single?.Dispose();
        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Environment.ProcessPath!, "--suite " + suite) { WorkingDirectory = AppContext.BaseDirectory, UseShellExecute = false });
        Exit();
    }

    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    static extern int MessageBoxW(IntPtr owner, string text, string caption, uint type);
}
