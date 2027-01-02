using System.Text.RegularExpressions;

namespace MscTray;

/// <summary>Pure rules for "does this file change need a server restart?". Server code restarts the server; client files
/// served from disk, tests, docs, data, logs and images do not. Patterns are globs on the forward-slash path
/// (`**` any folders, `*` within a name, `?` one character); a pattern without a leading `/` may match at any depth.
/// The list is Defaults (config.json "restartIgnore" replaces it) plus the server's "clientOnly" globs: page scripts that no
/// server code imports.</summary>
public static class RestartRules
{
    public static readonly string[] Defaults =
    {
        "**/*.test.mjs", "**/*.test.js", "**/tests/**", "**/web/**", "**/docs/**", "**/data/**", "**/logs/**", "**/dist/**", "**/bin/**", "**/obj/**",
        "**/node_modules/**", "**/.git/**", "**/*.md", "**/*.png", "**/*.jpg", "**/*.svg", "**/*.ico", "**/*.css", "**/*.html", "**/*.log", "**/*.tmp",
        "**/*.db", "**/*.db-wal", "**/*.db-shm", "**/*.db-journal",
    };
    /// <summary>Server code extensions that can need a restart; anything else never does.</summary>
    static readonly string[] Code = { ".mjs", ".js", ".cjs", ".json" };

    public static Regex ToRegex(string glob)
    {
        var g = glob.Replace('\\', '/'); if (!g.StartsWith("/") && !g.StartsWith("**/")) g = "**/" + g;
        var sb = new System.Text.StringBuilder("^");
        for (var i = 0; i < g.Length; i++)
        {
            var c = g[i];
            if (c == '*' && i + 1 < g.Length && g[i + 1] == '*') { i++; if (i + 1 < g.Length && g[i + 1] == '/') { i++; sb.Append("(?:.*/)?"); } else sb.Append(".*"); }
            else if (c == '*') sb.Append("[^/]*");
            else if (c == '?') sb.Append("[^/]");
            else sb.Append(Regex.Escape(c.ToString()));
        }
        return new Regex(sb.Append('$').ToString(), RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }

    public static Regex[] Compile(IEnumerable<string>? globs, IEnumerable<string>? extra = null) => (globs ?? Defaults).Concat(extra ?? Array.Empty<string>()).Select(ToRegex).ToArray();

    /// <summary>True when a change to this path must restart the server.</summary>
    public static bool NeedsRestart(string path, Regex[] ignore)
    {
        var n = path.Replace('\\', '/');
        if (!Code.Any(e => n.EndsWith(e, StringComparison.OrdinalIgnoreCase))) return false;
        return !ignore.Any(r => r.IsMatch(n));
    }
}

/// <summary>Coalesces a burst of changes: restart after quiet ms without a change, but at most max ms after the first one.</summary>
public sealed class ChangeBurst
{
    public int Count { get; private set; } public string? First { get; private set; } public string? Last { get; private set; }
    DateTime firstAt, lastAt;
    public HashSet<string> Files { get; } = new(StringComparer.OrdinalIgnoreCase);
    public void Add(string file, DateTime now) { if (Count == 0) { First = file; firstAt = now; } Last = file; lastAt = now; Count++; Files.Add(file); }
    public bool Due(DateTime now, int quietMs = 3000, int maxMs = 30000) => Count > 0 && ((now - lastAt).TotalMilliseconds >= quietMs || (now - firstAt).TotalMilliseconds >= maxMs);
    public void Clear() { Count = 0; First = Last = null; Files.Clear(); }
}
