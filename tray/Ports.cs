using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace MscTray;

/// <summary>The suites' ports. Defaults are in shared/apps.json; the user's own choice is in &lt;userdata&gt;/ports.json, for example
/// {"msclassic": 8771}. Only whole numbers 1024 to 65535 count; a missing or broken file means the defaults. The Node side reads the same file.</summary>
public static class Ports
{
    public const int Min = 1024, Max = 65535;
    public static readonly string[] Suites = { "msclassic", "personal", "monoframe", "mono" };

    /// <summary>env SUITE_PORTS_FILE, else ports.json in the data root: env MSC_DATA_ROOT, else "local.root" of shared/storage.json,
    /// else the folder "userdata" next to the web-apps folder.</summary>
    public static string OverrideFile(string webApps)
    {
        var file = Environment.GetEnvironmentVariable("SUITE_PORTS_FILE");
        if (!string.IsNullOrEmpty(file)) return file;
        var root = Environment.GetEnvironmentVariable("MSC_DATA_ROOT");
        if (string.IsNullOrEmpty(root))
        {
            try
            {
                using var j = JsonDocument.Parse(File.ReadAllText(Path.Combine(webApps, "shared", "storage.json")));
                root = j.RootElement.GetProperty("local").GetProperty("root").GetString();
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or KeyNotFoundException or InvalidOperationException) { /* default */ }
        }
        if (string.IsNullOrEmpty(root)) root = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(webApps).TrimEnd('\\', '/'))!, "userdata");
        return Path.Combine(root, "ports.json");
    }

    static JsonObject Read(string file)
    {
        try { return JsonNode.Parse(File.ReadAllText(file)) as JsonObject ?? new JsonObject(); }   // ReadAllText drops a BOM
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException) { return new JsonObject(); }
    }

    /// <summary>The valid overrides in the file.</summary>
    public static Dictionary<string, int> Overrides(string file)
    {
        var found = new Dictionary<string, int>();
        try
        {
            using var j = JsonDocument.Parse(File.ReadAllText(file));
            foreach (var p in j.RootElement.EnumerateObject())
                if (p.Value.ValueKind == JsonValueKind.Number && p.Value.TryGetDouble(out var d) && d >= Min && d <= Max && d == Math.Floor(d)) found[p.Name] = (int)d;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException) { /* defaults */ }
        return found;
    }

    /// <summary>The default port of a suite (shared/apps.json); 0 when it cannot be read.</summary>
    public static int Default(string webApps, string suite)
    {
        try
        {
            using var j = JsonDocument.Parse(File.ReadAllText(Path.Combine(webApps, "shared", "apps.json")));
            return j.RootElement.GetProperty("suites").GetProperty(suite).GetProperty("port").GetInt32();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or KeyNotFoundException or InvalidOperationException) { return 0; }
    }

    public static int Effective(string webApps, string suite) => Overrides(OverrideFile(webApps)).TryGetValue(suite, out var p) ? p : Default(webApps, suite);

    /// <summary>Why this port cannot be used for the suite, or null when it can.</summary>
    public static string? Problem(string webApps, string suite, double port)
    {
        if (double.IsNaN(port) || port != Math.Floor(port) || port < Min || port > Max) return $"Use a whole number from {Min} to {Max}.";
        foreach (var other in Suites)
            if (other != suite && Effective(webApps, other) == (int)port) return $"Port {(int)port} is used by the {other} suite.";
        return null;
    }

    /// <summary>Saves the suite's port; other entries are kept, and the default removes the entry. The file is swapped in whole.</summary>
    public static void Save(string webApps, string suite, int port)
    {
        var file = OverrideFile(webApps);
        var all = Read(file);
        if (port == Default(webApps, suite)) all.Remove(suite); else all[suite] = port;
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(file))!);
        var temp = file + "." + Environment.ProcessId + ".tmp";
        File.WriteAllText(temp, all.ToJsonString(new JsonSerializerOptions { WriteIndented = true }) + "\n");
        File.Move(temp, file, true);
    }
}
