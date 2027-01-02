using System.Diagnostics;
using System.Net.Http;
using System.Net.Sockets;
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
    Process? proc; readonly List<FileSystemWatcher> watchers = new();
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
    volatile bool up;       // last port probe (Tick); the UI thread reads this and never probes itself
    static readonly System.Collections.Concurrent.ConcurrentDictionary<string, object> logLocks = new(StringComparer.OrdinalIgnoreCase);

    public ServerRunner(ServerDef d, string trayRoot, string logDir)
    {
        def = d; this.logDir = logDir; Directory.CreateDirectory(logDir);
        log = Path.Combine(logDir, def.Id + ".log");
        folder = Path.GetFullPath(Path.Combine(trayRoot, d.Folder));
        ignore = RestartRules.Compile(d.RestartIgnore, d.ClientOnly);
        foreach (var w in d.Watch)
        {
            var path = Path.GetFullPath(Path.Combine(trayRoot, w)); var one = File.Exists(path);   // a watch entry is a folder or a single file
            if (!one && !Directory.Exists(path)) continue;
            var fw = new FileSystemWatcher(one ? Path.GetDirectoryName(path)! : path, one ? Path.GetFileName(path) : "*") { IncludeSubdirectories = !one, NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName, EnableRaisingEvents = true };
            FileSystemEventHandler h = (_, e) => OnFile(e.FullPath, one); fw.Changed += h; fw.Created += h; fw.Renamed += (_, e) => OnFile(e.FullPath, one); watchers.Add(fw);
        }
        Append(log, $"tray supervising {def.Name} on port {def.Port}, folder {folder}");
        watchdog = new System.Threading.Timer(_ => Tick(), null, Timeout.Infinite, Timeout.Infinite);
    }

    /// <summary>Our own child runs, or the last Tick found something listening on the port. Never blocks.</summary>
    public bool Running => up || Owned;
    /// <summary>The user (or the tray at start) wants it up, whether or not it is up right now.</summary>
    public bool Wanted => wanted;
    public bool Owned => proc is { HasExited: false };
    bool PortOpen() { try { using var c = new TcpClient(); return c.ConnectAsync("127.0.0.1", def.Port).Wait(250); } catch { return false; } }

    /// <summary>Pure rule for the wait before the next restart after n quick deaths: 2, 4, 8, 16, 30 s.</summary>
    public static TimeSpan Backoff(int n) => TimeSpan.FromSeconds(Math.Min(30, 1 << Math.Clamp(n, 1, 5)));

    readonly ChangeBurst burst = new(); System.Threading.Timer? burstTimer; readonly Regex[] ignore;

    /// <param name="listed">The file is its own watch entry: the ignore globs do not apply to it (for example a server import under web/).</param>
    void OnFile(string p, bool listed)
    {
        if (!wanted || !RestartRules.NeedsRestart(p, listed ? Array.Empty<Regex>() : ignore)) return;
        lock (burst)
        {
            burst.Add(p, DateTime.UtcNow);
            burstTimer ??= new System.Threading.Timer(_ => BurstTick(), null, 500, 500);
        }
    }

    void BurstTick()
    {
        string? first, last; int n; string[] files;
        lock (burst)
        {
            if (!burst.Due(DateTime.UtcNow)) return;
            first = burst.First; last = burst.Last; n = burst.Count; files = burst.Files.ToArray(); burst.Clear(); burstTimer?.Dispose(); burstTimer = null;
        }
        if (!wanted || !Owned) return;
        // preflight: a file that does not parse keeps the running server (the old code) up; the next save tries again
        foreach (var f in files)
            if (ParseError(f) is { } why) { LastError = "not restarted: " + Path.GetFileName(f); Append(log, $"not restarting, the old code keeps running: {f} does not parse: {why}"); Changed?.Invoke(); return; }
        LastError = null;
        Append(log, $"restarting after a server-code change: {first} ({n} change{(n == 1 ? "" : "s")} coalesced, last: {last})");
        KillOwned(); failures = 0; nextTry = DateTime.MinValue; Thread.Sleep(600); Tick();
    }

    /// <summary>Why a changed code file does not parse (node --check, or JSON), else null. A removed file and a check that cannot run pass.</summary>
    static string? ParseError(string file)
    {
        try
        {
            if (!File.Exists(file)) return null;
            if (file.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
            {
                System.Text.Json.JsonDocument.Parse(File.ReadAllText(file), new() { CommentHandling = System.Text.Json.JsonCommentHandling.Skip, AllowTrailingCommas = false }).Dispose();
                return null;
            }
            var psi = new ProcessStartInfo(FindNode()) { CreateNoWindow = true, UseShellExecute = false, RedirectStandardError = true };
            psi.ArgumentList.Add("--check"); psi.ArgumentList.Add(file);
            using var p = Process.Start(psi);
            if (p == null) return null;
            var err = p.StandardError.ReadToEndAsync();
            if (!p.WaitForExit(10000)) { p.Kill(); return null; }
            if (p.ExitCode == 0) return null;
            return err.Result.Split('\n').Select(l => l.Trim()).FirstOrDefault(l => l.Contains("Error")) ?? "syntax error";
        }
        catch (System.Text.Json.JsonException e) { return e.Message; }
        catch { return null; }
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
        var open = !Owned && PortOpen();   // probes (TCP here, HTTP below) run outside the lock, so Stop never waits for them
        string running;
        lock (gate)
        {
            try
            {
                up = open || Owned;
                if (!wanted) { SetStatus("stopped"); return; }
                if (proc is { HasExited: false })
                {
                    if (failures > 0 && DateTime.UtcNow - startedAt > TimeSpan.FromSeconds(60)) failures = 0;
                    running = $"running (pid {proc.Id})";
                }
                else
                {
                    if (proc != null) { Append(log, $"server exited with code {SafeExit(proc)}"); proc = null; }
                    if (!open)
                    {
                        if (DateTime.UtcNow < nextTry) { SetStatus($"restarting in {Math.Max(1, (int)(nextTry - DateTime.UtcNow).TotalSeconds)} s"); return; }
                        Spawn(); return;
                    }
                    running = "running (started elsewhere)"; LastError = null;   // adopted: the tray takes over when it ends
                }
            }
            catch (Exception e) { LastError = e.Message; Append(log, "supervisor error: " + e.Message); return; }
        }
        var health = Health();
        lock (gate) { if (wanted) SetStatus(running + health); }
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
            if (def.Port > 0) psi.Environment["PORT"] = def.Port.ToString();   // the server listens where the tray probes
            var p = Process.Start(psi);
            if (p == null) { LastError = "node did not start"; SetStatus("failed to start"); return; }
            if (!JobObject.Add(p)) Append(log, "could not tie node to the tray; it may outlive a forced stop");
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

    /// <summary>GET /__health (a route of every suite): any HTTP answer means the server is up.</summary>
    string Health()
    {
        try { using var r = http.GetAsync($"http://127.0.0.1:{def.Port}/__health").Result; return ""; }
        catch { return ", not answering yet"; }
    }

    void SetStatus(string s) { Status = s; if (s != lastStatus) { lastStatus = s; Changed?.Invoke(); } }

    static void Append(string file, string? line)
    {
        if (line == null) return;
        try
        {
            lock (logLocks.GetOrAdd(file, _ => new object()))   // stdout, stderr and tray lines come from different threads
            {
                var fi = new FileInfo(file); if (fi.Exists && fi.Length > 5_000_000) { File.Move(file, file + ".1", true); }
                File.AppendAllText(file, $"{DateTime.Now:HH:mm:ss} {line}{Environment.NewLine}");
            }
        }
        catch { /* log is best effort */ }
    }

    /// <summary>User Stop: no restart. Also ends a copy someone started by hand, otherwise the port stays open and Stop would seem to do nothing.</summary>
    public void Stop()
    {
        wanted = false;
        KillOwned(); KillPortOwner(); up = false;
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
