using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;

namespace WeddingPlanner.Api;

/// <summary>
/// The video links on a business profile (2026-12-02): a business pastes links to videos it
/// already has on YouTube or Instagram, and its public profile plays them in place. We
/// store no video. Only links this class recognizes are saved, each in one canonical form, because
/// the profile page builds the player's address from them: an address from anywhere else never
/// gets into a frame. The site's own copy of these rules is frontend/src/app/core/video-links.ts;
/// change both together.
/// </summary>
public static partial class VideoLinks
{
    /// <summary>How many a profile can have.</summary>
    public const int Max = 6;

    [GeneratedRegex("^[A-Za-z0-9_-]{11}$")]
    private static partial Regex YouTubeId();

    [GeneratedRegex("^[A-Za-z0-9_-]{5,40}$")]
    private static partial Regex InstagramCode();

    /// <summary>The link in its canonical form, or null when it is not a video link we can play.</summary>
    public static string? Normalize(string? raw)
    {
        var text = raw?.Trim();
        if (string.IsNullOrEmpty(text) || text.Length > 300) return null;
        // A browser reads "\" before the "?" as "/", and "//youtu.be/x" as a link without its scheme;
        // the site's copy of these rules gets both from the browser, so this one does them by hand.
        var cut = text.IndexOfAny(new[] { '?', '#' });
        text = cut < 0 ? text.Replace('\\', '/') : text[..cut].Replace('\\', '/') + text[cut..];
        if (!text.Contains("://", StringComparison.Ordinal)) text = "https://" + text.TrimStart('/');
        if (!Uri.TryCreate(text, UriKind.Absolute, out var uri)) return null;
        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) return null;

        var host = uri.Host.ToLowerInvariant();
        foreach (var prefix in new[] { "www.", "m." })
            if (host.StartsWith(prefix, StringComparison.Ordinal)) host = host[prefix.Length..];
        var parts = uri.AbsolutePath.Split('/', StringSplitOptions.RemoveEmptyEntries);
        var query = QueryHelpers.ParseQuery(uri.Query);
        // as a browser's searchParams.get: the name exactly as written ("v", not "V"), and the first value when it is there twice
        string? Asked(string name) => query.FirstOrDefault(pair => pair.Key == name).Value.FirstOrDefault();

        switch (host)
        {
            case "youtu.be":
                return YouTube(parts.ElementAtOrDefault(0), vertical: false);
            case "youtube.com" or "music.youtube.com" or "youtube-nocookie.com":
                return parts.ElementAtOrDefault(0) switch
                {
                    "watch" => YouTube(Asked("v"), vertical: false),
                    "shorts" => YouTube(parts.ElementAtOrDefault(1), vertical: true),
                    "embed" or "live" or "v" => YouTube(parts.ElementAtOrDefault(1), vertical: false),
                    _ => null,
                };
            case "instagram.com":
            {
                // instagram.com/reel/CODE/, /p/CODE/, /tv/CODE/, also behind a user name. Not
                // instagram.com/share/reel/…: that is a forwarding link, and what follows is not
                // the reel's code.
                var at = Array.FindIndex(parts, p => p is "reel" or "reels" or "p" or "tv");
                var code = at < 0 || at > 1 || parts[0] == "share" ? null : parts.ElementAtOrDefault(at + 1);
                if (code is null || !InstagramCode().IsMatch(code)) return null;
                var kind = parts[at] == "reels" ? "reel" : parts[at];
                return $"https://www.instagram.com/{kind}/{code}/";
            }
            default:
                return null;
        }
    }

    // "videoseries" is how a whole playlist is embedded; it happens to be shaped like a video's id
    private static string? YouTube(string? id, bool vertical) =>
        id is null || !YouTubeId().IsMatch(id) || id == "videoseries"
            ? null
            : vertical ? $"https://www.youtube.com/shorts/{id}" : $"https://www.youtube.com/watch?v={id}";

    /// <summary>
    /// The list to save: empty lines dropped, each link canonical, no link twice. False when a line
    /// is not a video link we can play; nothing is saved then, so the business sees which one
    /// instead of losing it silently. More than <see cref="Max"/> is for the caller to refuse, for
    /// the same reason.
    /// </summary>
    public static bool TryClean(IEnumerable<string>? raw, out List<string> clean)
    {
        clean = new List<string>();
        foreach (var line in raw ?? Enumerable.Empty<string>())
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            var link = Normalize(line);
            if (link is null) return false;
            if (!clean.Contains(link)) clean.Add(link);
        }
        return true;
    }
}
