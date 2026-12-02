using System.Text;
using WeddingPlanner.Api.Email;
using WeddingPlanner.Infrastructure.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace WeddingPlanner.Api.Auth;

/// <summary>Settings of <see cref="EmailConfirmTokenProvider"/>: its own, so its links can live longer than reset links.</summary>
public class EmailConfirmTokenProviderOptions : DataProtectionTokenProviderOptions
{
}

/// <summary>
/// Signs the tokens in "confirm your e-mail" links. A provider of its own because Identity's
/// default one is set to an hour for password resets (Program.cs), and a confirmation mail is
/// often opened days later.
/// </summary>
public class EmailConfirmTokenProvider : DataProtectorTokenProvider<AppUser>
{
    public const string ProviderName = "EmailConfirm";

    public EmailConfirmTokenProvider(
        IDataProtectionProvider dataProtection,
        IOptions<EmailConfirmTokenProviderOptions> options,
        ILogger<DataProtectorTokenProvider<AppUser>> logger)
        : base(dataProtection, options, logger)
    {
    }
}

/// <summary>
/// E-mail confirmation, the light kind (Beka, 2026-12-02): a new password account works at once and
/// gets a link by mail; until the link is opened the account is "pending". Pending only matters in
/// two places: its address is left out of the news list (AdminController.NewsEmails), and an admin
/// is told before publishing its business profile (AdminController.Approve). Nothing else looks.
/// <para>
/// Accounts made before this existed were never asked (<see cref="AppUser.MustConfirmEmail"/> is
/// false), so they are not pending; they can still confirm from the account page. Google
/// sign-ins are confirmed by Google.
/// </para>
/// </summary>
public class EmailConfirmation
{
    /// <summary>How long a confirmation link works. It also dies when the password changes.</summary>
    public static readonly TimeSpan LinkLifetime = TimeSpan.FromDays(7);

    /// <summary>At most one confirmation mail per account per window.</summary>
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromMinutes(1);

    private readonly UserManager<AppUser> _users;
    private readonly EmailOutbox _outbox;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _config;
    private readonly ILogger<EmailConfirmation> _logger;

    public EmailConfirmation(
        UserManager<AppUser> users, EmailOutbox outbox, IMemoryCache cache, IConfiguration config, ILogger<EmailConfirmation> logger)
    {
        _users = users;
        _outbox = outbox;
        _cache = cache;
        _config = config;
        _logger = logger;
    }

    /// <summary>Asked to confirm and has not yet.</summary>
    public static bool Pending(AppUser user) => user.MustConfirmEmail && !user.EmailConfirmed;

    public enum Sent { Queued, AlreadyConfirmed, TooSoon }

    /// <summary>
    /// Queues the mail with the link. Never throws: a sign-up must not fail because a mail could
    /// not be queued (the account page can send another).
    /// </summary>
    public async Task<Sent> SendAsync(AppUser user, string? lang)
    {
        if (user.EmailConfirmed || user.Email is null) return Sent.AlreadyConfirmed;

        var cooldownKey = $"emailconfirm:{user.Id}";
        if (_cache.TryGetValue(cooldownKey, out _)) return Sent.TooSoon;
        _cache.Set(cooldownKey, true, ResendCooldown);

        try
        {
            var token = await _users.GenerateEmailConfirmationTokenAsync(user);
            var link = $"{SiteLinks.FrontendOrigin(_config)}/confirm-email" +
                       $"?uid={Uri.EscapeDataString(user.Id)}" +
                       $"&token={WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token))}";
            if (!_outbox.TryEnqueue(ConfirmEmailEmail.Build(user.Email, link, lang, SiteLinks.Brand(_config))))
                _logger.LogError("Email queue full: a confirmation mail was dropped.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "A confirmation mail could not be prepared.");
        }
        return Sent.Queued;
    }

    /// <summary>
    /// The link was opened. True when the address is confirmed now or was already; false for a
    /// link that is wrong, too old, or from before a password change.
    /// </summary>
    public async Task<bool> ConfirmAsync(string userId, string encodedToken)
    {
        string token;
        try
        {
            token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(encodedToken));
        }
        catch (FormatException)
        {
            return false;
        }

        var user = await _users.FindByIdAsync(userId);
        if (user is null) return false;
        if (user.EmailConfirmed) return true;

        // No new security stamp: sign-ins carry on (TokenService.StampClaim).
        var result = await _users.ConfirmEmailAsync(user, token);
        return result.Succeeded;
    }
}
