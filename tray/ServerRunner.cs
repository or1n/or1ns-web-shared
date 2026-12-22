using System.Diagnostics;
using System.Net.Http;
using System.Net.Sockets;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace MscTray;

/// <summary>Starts, stops and SUPERVISES one node server. No console window; output goes to a log file.
/// A watchdog ticks every few seconds: when the server is wanted (the user did not press Stop) and nothing listens on its port,
/// it starts it again with a growing wait (2, 4, 8 ... 30 s) so a server that dies at once is not restarted in a tight loop.
/// A server that was started by hand (port already open) is adopted: the tray takes over when it ends.</summary>
public sealed class ServerRunner : IDisposable
{
    readonly ServerDef def; readonly string folder; readonly string logDir; readonly string log;
    readonly object gate = new();
    Process? proc; readonly List<FileSystemWatcher> watchers = new(); CancellationTokenSource? debounce;
    readonly System.Threading.Timer watchdog; readonly HttpClient http = new() { Timeout = TimeSpan.FromSeconds(1.5) };
    public string Name => def.Name; public int Port => def.Port; public string? OpenUrl => def.Open; public string Id => def.Id;
    public event Action? Changed;
    public string? LastError { get; private set; }
    /// <summary>One short line for the tooltip: running (own or started elsewhere), waiting to restart, stopped.</summary>
    public string Status { get; private set; } = "stopped";
    public string LogFile => log;
    bool wanted;            // the user (or the tray at start) asked for it to run
    int failures;           // quick deaths in a row; reset when it stayed up for a minute
    DateTime nextTry = DateTime.MinValue, startedAt = DateTime.MinValue;
    string? lastStatus;

    public ServerRunner(ServerDef d, string trayRoot, string logDir)
    {
        def = d; this.logDir = logDir; Directory.CreateDirectory(logDir);
        log = Path.Combine(logDir, def.Id + ".log");
        folder = Path.GetFullPath(Path.Combine(trayRoot, d.Folder));
        ignore = RestartRules.Compile(d.RestartIgnore);
        foreach (var w in d.Watch)
        {
            var path = Path.GetFullPath(Path.Combine(trayRoot, w)); if (!Directory.Exists(path)) continue;
            var fw = new FileSystemWatcher(path) { IncludeSubdirectories = true, NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName, EnableRaisingEvents = true };
            FileSystemEventHandler h = (_, e) => OnFile(e.FullPath); fw.Changed += h; fw.Created += h; fw.Renamed += (_, e) => OnFile(e.FullPath); watchers.Add(fw);
        }
        Append(log, $"tray supervising {def.Name} on port {def.Port}, folder {folder}");
        watchdog = new System.Threading.Timer(_ => Tick(), null, Timeout.Infinite, Timeout.Infinite);
    }

    /// <summary>Listening on the port: true when our own child runs or any other process answers there.</summary>
    public bool Running => PortOpen() || proc is { HasExited: false };
    public bool Owned => proc is { HasExited: false };
    bool PortOpen() { try { using var c = new TcpClient(); return c.ConnectAsync("127.0.0.1", def.Port).Wait(250); } catch { return false; } }

    /// <summary>Pure rule for the wait before the next restart after n quick deaths: 2, 4, 8, 16, 30 s.</summary>
    public static TimeSpan Backoff(int n) => TimeSpan.FromSeconds(Math.Min(30, 1 << Math.Clamp(n, 1, 5)));

    readonly ChangeBurst burst = new(); System.Threading.Timer? burstTimer; Regex[] ignore = RestartRules.Defaults.Select(RestartRules.ToRegex).ToArray();

    void OnFile(string p)
    {
        if (!wanted || !RestartRules.NeedsRestart(p, ignore)) return;
        lock (burst)
        {
            burst.Add(p, DateTime.UtcNow);
            burstTimer ??= new System.Threading.Timer(_ => BurstTick(), null, 500, 500);
        }
    }

    void BurstTick()
    {
        string? first, last; int n;
        lock (burst)
        {
            if (!burst.Due(DateTime.UtcNow)) return;
            first = burst.First; last = burst.Last; n = burst.Count; burst.Clear(); burstTimer?.Dispose(); burstTimer = null;
        }
        if (!wanted || !Owned) return;
        Append(log, $"restarting after a server-code change: {first} ({n} change{(n == 1 ? "" : "s")} coalesced, last: {last})");
        KillOwned(); failures = 0; nextTry = DateTime.MinValue; Thread.Sleep(600); Tick();
    }

    /// <summary>The user asked for it to run. Starts now, or reports why it cannot.</summary>
    public void Start()
    {
        wanted = true; failures = 0; nextTry = DateTime.MinValue; LastError = null;
        Tick();
        watchdog.Change(5000, 5000);
    }

    void Tick()
    {
        lock (gate)
        {
            try
            {
                if (!wanted) { SetStatus("stopped"); return; }
                if (proc is { HasExited: false })
                {
                    if (failures > 0 && DateTime.UtcNow - startedAt > TimeSpan.FromSeconds(60)) failures = 0;
                    SetStatus($"running (pid {proc.Id}){Health()}"); return;
                }
                if (proc != null) { Append(log, $"server exited with code {SafeExit(proc)}"); proc = null; }
                if (PortOpen()) { SetStatus($"running (started elsewhere){Health()}"); LastError = null; return; }   // adopted: the tray takes over when it ends
                if (DateTime.UtcNow < nextTry) { SetStatus($"restarting in {Math.Max(1, (int)(nextTry - DateTime.UtcNow).TotalSeconds)} s"); return; }
                Spawn();
            }
            catch (Exception e) { LastError = e.Message; Append(log, "supervisor error: " + e.Message); }
        }
    }
    static int SafeExit(Process p) { try { return p.ExitCode; } catch { return -1; } }

    void Spawn()
    {
        failures++;
        nextTry = DateTime.UtcNow + Backoff(failures);
        try
        {
            var node = FindNode();
            var psi = new ProcessStartInfo(node, def.Script) { WorkingDirectory = folder, CreateNoWindow = true, UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
            var p = Process.Start(psi);
            if (p == null) { LastError = "node did not start"; SetStatus("failed to start"); return; }
            p.OutputDataReceived += (_, e) => Append(log, e.Data); p.ErrorDataReceived += (_, e) => Append(log, e.Data);
            p.BeginOutputReadLine(); p.BeginErrorReadLine();
            p.EnableRaisingEvents = true; p.Exited += (_, _) => { Changed?.Invoke(); _ = Task.Run(Tick); };
            proc = p; startedAt = DateTime.UtcNow; LastError = null;
            Append(log, $"started {node} {def.Script} (pid {p.Id}, attempt {failures})");
            SetStatus($"starting (pid {p.Id})");
        }
        catch (Exception e) { LastError = e.Message; SetStatus("failed to start"); Append(log, "start failed: " + e.Message); }
    }

    /// <summary>node.exe from PATH, else the usual install folders (a tray started at logon can have a shorter PATH than a terminal).</summary>
    static string FindNode()
    {
        foreach (var d in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries))
        { try { var f = Path.Combine(d.Trim('"'), "node.exe"); if (File.Exists(f)) return f; } catch { } }
        foreach (var f in new[] { @"C:\nvm4w\nodejs\node.exe", Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"nodejs\node.exe"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\nodejs\node.exe") })
            if (File.Exists(f)) return f;
        return "node.exe";
    }

    /// <summary>GET /api/version (the hub) or / on the port: any HTTP answer means it is healthy; the pid shows in the tooltip when given.</summary>
    string Health()
    {
        try
        {
            using var r = http.GetAsync($"http://127.0.0.1:{def.Port}/api/version").Result;
            if (r.IsSuccessStatusCode)
            {
                try { using var d = JsonDocument.Parse(r.Content.ReadAsStringAsync().Result); if (d.RootElement.TryGetProperty("node", out var v)) return $", node {v.GetString()}"; } catch { }
                return "";
            }
            return "";   // 302 or 404: the server answers, which is enough
        }
        catch { return ", not answering yet"; }
    }

    void SetStatus(string s) { Status = s; if (s != lastStatus) { lastStatus = s; Changed?.Invoke(); } }

    static void Append(string file, string? line)
    {
        if (line == null) return;
        try
        {
            var fi = new FileInfo(file); if (fi.Exists && fi.Length > 5_000_000) { File.Move(file, file + ".1", true); }
            File.AppendAllText(file, $"{DateTime.Now:HH:mm:ss} {line}{Environment.NewLine}");
        }
        catch { /* log is best effort */ }
    }

    /// <summary>User Stop: no restart. Also ends a copy someone started by hand, otherwise the port stays open and Stop would seem to do nothing.</summary>
    public void Stop()
    {
        wanted = false; debounce?.Cancel();
        KillOwned(); KillPortOwner();
        SetStatus("stopped"); Changed?.Invoke();
    }

    public void Restart() { Stop(); Thread.Sleep(900); Start(); }

    void KillOwned()
    {
        lock (gate) { try { if (proc is { HasExited: false }) { proc.Kill(entireProcessTree: true); proc.WaitForExit(2000); } } catch { /* already gone */ } proc = null; }
    }

    /// <summary>Ends the node process that listens on this port when it is not our child (netstat gives its pid). Only node.exe is ended.</summary>
    void KillPortOwner()
    {
        try
        {
            var psi = new ProcessStartInfo("netstat.exe", "-ano -p tcp") { CreateNoWindow = true, UseShellExecute = false, RedirectStandardOutput = true };
            using var n = Process.Start(psi)!; var text = n.StandardOutput.ReadToEnd(); n.WaitForExit(3000);
            foreach (var line in text.Split('\n'))
            {
                var c = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (c.Length >= 5 && c[3] == "LISTENING" && (c[1] == $"127.0.0.1:{def.Port}" || c[1] == $"0.0.0.0:{def.Port}") && int.TryParse(c[4], out var pid))
                {
                    using var o = Process.GetProcessById(pid);
                    if (o.ProcessName.Equals("node", StringComparison.OrdinalIgnoreCase)) { Append(log, $"stopping node pid {pid} that listens on {def.Port}"); o.Kill(true); o.WaitForExit(2000); }
                }
            }
        }
        catch (Exception e) { Append(log, "could not stop the process on the port: " + e.Message); }
    }

    public void Dispose() { burstTimer?.Dispose(); watchdog.Dispose(); foreach (var w in watchers) w.Dispose(); wanted = false; KillOwned(); }
}
