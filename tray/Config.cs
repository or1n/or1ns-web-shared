using System.Text.Json;

namespace MscTray;

public sealed record ServerDef(string Id, string Name, string Folder, string Script, int Port, string? Open, string[] Watch, string[]? RestartIgnore = null, string[]? ClientOnly = null);
public sealed record PageDef(string Name, string Url);

/// <summary>Each suite keeps its own tray settings in its own repo (msclassic/apps/tray/config.json, personal/tray/config.json);
/// this program is the same for both and lives in the shared repo.</summary>
public sealed class TrayConfig
{
    public required string Suite { get; init; }
    public required string Label { get; init; }
    public required string Root { get; init; }
    /// <summary>The web-apps folder (holds shared/apps.json); empty when not found.</summary>
    public required string WebApps { get; init; }
    public required List<ServerDef> Servers { get; init; }
    public required List<PageDef> Pages { get; init; }

    public static TrayConfig Load(string suite)
    {
        var root = FindRoot(suite);
        var file = Path.Combine(root, "config.json");
        using var doc = JsonDocument.Parse(File.ReadAllText(file), new JsonDocumentOptions { CommentHandling = JsonCommentHandling.Skip });
        var servers = new List<ServerDef>();
        var pages = new List<PageDef>();
        foreach (var s in doc.RootElement.GetProperty("servers").EnumerateArray())
        {
            string Str(string k) => s.TryGetProperty(k, out var v) ? v.GetString() ?? "" : "";
            string[]? List(string k) => s.TryGetProperty(k, out var v) ? v.EnumerateArray().Select(x => x.GetString() ?? "").ToArray() : null;
            var watch = s.TryGetProperty("watch", out var w) ? w.EnumerateArray().Select(x => x.GetString() ?? "").ToArray() : Array.Empty<string>();
            servers.Add(new ServerDef(Str("id"), Str("name"), Str("folder"), string.IsNullOrEmpty(Str("script")) ? "server.mjs" : Str("script"), s.TryGetProperty("port", out var p) ? p.GetInt32() : 0, Str("open") is { Length: > 0 } o ? o : null, watch, List("restartIgnore"), List("clientOnly")));
            if (s.TryGetProperty("pages", out var pg)) foreach (var x in pg.EnumerateArray()) pages.Add(new PageDef(x.GetProperty("name").GetString() ?? "", x.GetProperty("url").GetString() ?? ""));
        }
        // The suite's port: the user's ports.json, else shared/apps.json (the one place the hub and the apps read it); config.json's port is only the fallback
        var webApps = FindWebApps(root);
        var sp = webApps.Length > 0 ? Ports.Effective(webApps, suite) : 0;
        if (sp > 0) { for (var i = 0; i < servers.Count; i++) { var o = servers[i].Port; servers[i] = servers[i] with { Port = sp, Open = servers[i].Open?.Replace(":" + o + "/", ":" + sp + "/") }; pages = pages.Select(pg => new PageDef(pg.Name, pg.Url.Replace(":" + o + "/", ":" + sp + "/"))).ToList(); } }
        var label = doc.RootElement.TryGetProperty("label", out var l) ? l.GetString() ?? "" : "";
        return new TrayConfig { Suite = suite, Label = label.Length > 0 ? label : suite == "personal" ? "Personal" : suite == "monoframe" ? "Monoframe" : suite == "mono" ? "MONO Backoffice" : "MSClassic", Root = root, WebApps = webApps, Servers = servers, Pages = pages };
    }

    static string FindWebApps(string root)
    {
        for (var d = new DirectoryInfo(root); d != null; d = d.Parent)
            if (File.Exists(Path.Combine(d.FullName, "shared", "apps.json"))) return d.FullName;
        return "";
    }

    /// <summary>config-dir.txt next to the exe (written by publish.ps1), else env MSC_TRAY_CONFIG_DIR_&lt;SUITE&gt; (one per suite: a single
    /// shared variable once made every tray load the MSClassic menu), else walk up to web-apps and use the suite's tray folder.
    /// Every candidate must be THIS suite's folder (it ends in the suite's own path), so one suite can never load another's config.</summary>
    static string FindRoot(string suite)
    {
        var rel = suite == "personal" ? Path.Combine("personal", "tray") : suite == "monoframe" ? Path.Combine("monoframe", "tray") : suite == "mono" ? Path.Combine("mono-backoffice", "tray") : Path.Combine("msclassic", "apps", "tray");
        bool Mine(string? dir) => !string.IsNullOrEmpty(dir) && File.Exists(Path.Combine(dir, "config.json"))
            && Path.GetFullPath(dir).TrimEnd(Path.DirectorySeparatorChar).EndsWith(Path.DirectorySeparatorChar + rel, StringComparison.OrdinalIgnoreCase);
        var note = Path.Combine(AppContext.BaseDirectory, "config-dir.txt");
        if (File.Exists(note)) { var p = File.ReadAllText(note).Trim(); if (Mine(p)) return p; }
        var env = Environment.GetEnvironmentVariable("MSC_TRAY_CONFIG_DIR_" + suite.ToUpperInvariant());
        if (Mine(env)) return env!;
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
        {
            var a = Path.Combine(d.FullName, "web-apps", rel); if (Mine(a)) return a;
            a = Path.Combine(d.FullName, rel); if (Mine(a)) return a;
        }
        throw new FileNotFoundException($"The {suite} tray's config.json was not found. Set MSC_TRAY_CONFIG_DIR_{suite.ToUpperInvariant()} to the folder that holds it.");
    }
}
