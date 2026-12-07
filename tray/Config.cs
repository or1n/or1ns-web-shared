using System.Text.Json;

namespace MscTray;

public sealed record ServerDef(string Id, string Name, string Folder, string Script, int Port, string? Open, string[] Watch);
public sealed record PageDef(string Name, string Url);

/// <summary>Each suite keeps its own tray settings in its own repo (msclassic/apps/tray/config.json, personal/tray/config.json);
/// this program is the same for both and lives in the shared repo.</summary>
public sealed class TrayConfig
{
    public required string Suite { get; init; }
    public required string Label { get; init; }
    public required string Root { get; init; }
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
            var watch = s.TryGetProperty("watch", out var w) ? w.EnumerateArray().Select(x => x.GetString() ?? "").ToArray() : Array.Empty<string>();
            servers.Add(new ServerDef(Str("id"), Str("name"), Str("folder"), string.IsNullOrEmpty(Str("script")) ? "server.mjs" : Str("script"), s.TryGetProperty("port", out var p) ? p.GetInt32() : 0, Str("open") is { Length: > 0 } o ? o : null, watch));
            if (s.TryGetProperty("pages", out var pg)) foreach (var x in pg.EnumerateArray()) pages.Add(new PageDef(x.GetProperty("name").GetString() ?? "", x.GetProperty("url").GetString() ?? ""));
        }
        var label = doc.RootElement.TryGetProperty("label", out var l) ? l.GetString() ?? "" : "";
        return new TrayConfig { Suite = suite, Label = label.Length > 0 ? label : suite == "personal" ? "Personal" : suite == "monoframe" ? "Monoframe" : "MSClassic", Root = root, Servers = servers, Pages = pages };
    }

    /// <summary>Env MSC_TRAY_CONFIG_DIR, else config-dir.txt next to the exe (written by publish.ps1), else walk up to web-apps and use the suite's tray folder.</summary>
    static string FindRoot(string suite)
    {
        var env = Environment.GetEnvironmentVariable("MSC_TRAY_CONFIG_DIR");
        if (!string.IsNullOrEmpty(env) && File.Exists(Path.Combine(env, "config.json"))) return env;
        var note = Path.Combine(AppContext.BaseDirectory, "config-dir.txt");
        if (File.Exists(note)) { var p = File.ReadAllText(note).Trim(); if (File.Exists(Path.Combine(p, "config.json"))) return p; }
        var rel = suite == "personal" ? Path.Combine("personal", "tray") : suite == "monoframe" ? Path.Combine("monoframe", "tray") : Path.Combine("msclassic", "apps", "tray");
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
        {
            var a = Path.Combine(d.FullName, rel, "config.json"); if (File.Exists(a)) return Path.GetDirectoryName(a)!;
        }
        throw new FileNotFoundException($"The {suite} tray's config.json was not found. Set MSC_TRAY_CONFIG_DIR to the folder that holds it.");
    }
}
