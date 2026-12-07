using System.Diagnostics;
using System.Net.Sockets;

namespace MscTray;

/// <summary>Starts, stops and watches one node server. No console window; output goes to a log file.</summary>
public sealed class ServerRunner : IDisposable
{
    readonly ServerDef def; readonly string folder; readonly string logDir;
    Process? proc; readonly List<FileSystemWatcher> watchers = new(); CancellationTokenSource? debounce;
    public string Name => def.Name; public int Port => def.Port; public string? OpenUrl => def.Open; public string Id => def.Id;
    public event Action? Changed;
    public string? LastError { get; private set; }
    bool wanted;   // the user (or the tray at start) asked for it to run: a change restarts it even if it crashed meanwhile

    public ServerRunner(ServerDef d, string trayRoot, string logDir)
    {
        def = d; this.logDir = logDir; Directory.CreateDirectory(logDir);
        folder = Path.GetFullPath(Path.Combine(trayRoot, d.Folder));
        foreach (var w in d.Watch)
        {
            var path = Path.GetFullPath(Path.Combine(trayRoot, w)); if (!Directory.Exists(path)) continue;
            var fw = new FileSystemWatcher(path) { IncludeSubdirectories = true, NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName, EnableRaisingEvents = true };
            Append(Path.Combine(logDir, def.Id + ".log"), "watching " + path);
            FileSystemEventHandler h = (_, e) => OnFile(e.FullPath); fw.Changed += h; fw.Created += h; fw.Renamed += (_, e) => OnFile(e.FullPath); watchers.Add(fw);
        }
    }

    public bool Running => proc is { HasExited: false } || PortOpen();
    public bool Owned => proc is { HasExited: false };
    bool PortOpen() { try { using var c = new TcpClient(); return c.ConnectAsync("127.0.0.1", def.Port).Wait(250); } catch { return false; } }

    void OnFile(string p)
    {
        if (!wanted) return;
        var n = p.Replace('\\', '/'); if (n.Contains("/data/") || n.Contains("/logs/") || n.Contains("/node_modules/") || n.Contains("/.git/") || !(n.EndsWith(".mjs") || n.EndsWith(".js") || n.EndsWith(".json") || n.EndsWith(".html") || n.EndsWith(".css"))) return;
        debounce?.Cancel(); debounce = new CancellationTokenSource(); var t = debounce.Token;
        _ = Task.Delay(900, t).ContinueWith(_ => { if (!t.IsCancellationRequested) { Append(Path.Combine(logDir, def.Id + ".log"), "restarting after a change: " + p); Stop(false); System.Threading.Thread.Sleep(600); Start(); } }, TaskScheduler.Default);
    }

    public void Start()
    {
        wanted = true;
        if (Running) return; LastError = null;
        try
        {
            var psi = new ProcessStartInfo("node.exe", def.Script) { WorkingDirectory = folder, CreateNoWindow = true, UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
            proc = Process.Start(psi);
            if (proc != null)
            {
                var log = Path.Combine(logDir, def.Id + ".log");
                proc.OutputDataReceived += (_, e) => Append(log, e.Data); proc.ErrorDataReceived += (_, e) => Append(log, e.Data);
                proc.BeginOutputReadLine(); proc.BeginErrorReadLine();
                proc.EnableRaisingEvents = true; proc.Exited += (_, _) => Changed?.Invoke();
            }
        }
        catch (Exception e) { LastError = e.Message; Append(Path.Combine(logDir, def.Id + ".log"), "start failed: " + e); }
        Changed?.Invoke();
    }
    static void Append(string file, string? line) { if (line == null) return; try { File.AppendAllText(file, $"{DateTime.Now:HH:mm:ss} {line}{Environment.NewLine}"); } catch { /* log is best effort */ } }

    public void Stop() => Stop(true);
    void Stop(bool user)
    {
        if (user) wanted = false;
        try { if (proc is { HasExited: false }) { proc.Kill(entireProcessTree: true); proc.WaitForExit(2000); } } catch { /* already gone */ }
        proc = null; Changed?.Invoke();
    }
    public void Dispose() { foreach (var w in watchers) w.Dispose(); Stop(); }
}
