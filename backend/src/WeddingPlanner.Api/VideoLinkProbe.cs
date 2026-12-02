namespace WeddingPlanner.Api;

/// <summary>
/// Asks YouTube, when a business saves a video link, whether that video can be played on another
/// site at all (2026-12-02): a link to a video that was deleted, is private, or has embedding
/// switched off would sit on the profile as a player that only shows an error. YouTube answers
/// through its public oEmbed address, which needs no key.
/// <para>
/// It only ever says no on a clear answer. No connection, a timeout, a server error, "too many
/// requests", or being turned away while a video known to be fine is turned away too (YouTube is
/// refusing us, not the video): all of these let the link through, because refusing a good video
/// is the worse mistake. Instagram has no such address without an app key, so its links are not
/// asked about; a missing reel shows Instagram's own "post may have been removed" in the frame.
/// </para>
/// Off with <c>Videos:CheckLinks=false</c>.
/// </summary>
public class VideoLinkProbe
{
    /// <summary>A video known to be public and playable anywhere: asked about only to tell "this video is refused" from "we are refused".</summary>
    private const string Control = "https://www.youtube.com/watch?v=aqz-KE-bpKQ";

    private readonly HttpClient _http;
    private readonly bool _enabled;
    private readonly ILogger<VideoLinkProbe> _logger;

    public VideoLinkProbe(HttpClient http, IConfiguration config, ILogger<VideoLinkProbe> logger)
    {
        _http = http;
        _enabled = config.GetValue("Videos:CheckLinks", true);
        _logger = logger;
    }

    private enum Answer { Playable, Refused, Missing, Unknown }

    /// <summary>
    /// True unless YouTube clearly says the video is not there or may not be shown elsewhere.
    /// <paramref name="link"/> is a canonical link (VideoLinks.Normalize).
    /// </summary>
    public async Task<bool> CanPlayAsync(string link, CancellationToken ct = default)
    {
        if (!_enabled) return true;
        if (!link.StartsWith("https://www.youtube.com/", StringComparison.Ordinal)) return true; // Instagram: nobody to ask

        switch (await AskAsync(link, ct))
        {
            case Answer.Missing:
                return false;
            case Answer.Refused:
                // "not allowed" is also what YouTube says to a caller it has blocked: believe it
                // only if a video we know is fine still gets through
                if (link == Control || await AskAsync(Control, ct) == Answer.Playable) return false;
                _logger.LogWarning("Video check: YouTube refuses the control video too, so links are let through.");
                return true;
            default:
                return true;
        }
    }

    private async Task<Answer> AskAsync(string link, CancellationToken ct)
    {
        try
        {
            using var res = await _http.GetAsync($"https://www.youtube.com/oembed?format=json&url={Uri.EscapeDataString(link)}", ct);
            if (res.IsSuccessStatusCode) return Answer.Playable;
            return (int)res.StatusCode switch
            {
                // 400 for an id nobody has, 404 for a link it can't read
                400 or 404 or 410 => Answer.Missing,
                // private, or its owner switched embedding off
                401 or 403 => Answer.Refused,
                _ => Answer.Unknown,
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or OperationCanceledException)
        {
            if (ct.IsCancellationRequested) throw;
            return Answer.Unknown;
        }
    }
}
