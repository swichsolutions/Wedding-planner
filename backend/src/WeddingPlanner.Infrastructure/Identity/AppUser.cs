using Microsoft.AspNetCore.Identity;

namespace WeddingPlanner.Infrastructure.Identity;

/// <summary>
/// Application user. Roles: Couple, Vendor, Admin. Vendor-role users are linked to the
/// Vendor record they manage via <see cref="VendorId"/>.
/// </summary>
public class AppUser : IdentityUser
{
    public string? DisplayName { get; set; }
    public int? VendorId { get; set; }

    /// <summary>
    /// When the user agreed to get news and offers by e-mail (the optional box at sign-up, or the
    /// switch on the account page); null while they have not, or after they switched it off.
    /// Marketing mail goes only to accounts with a value here. Service mail does not look at it.
    /// </summary>
    public DateTimeOffset? NewsConsentAt { get; set; }

    /// <summary>
    /// When the user ticked "I agree to the terms and the privacy policy" at sign-up (required by
    /// the forms since 2026-11-26). Null for accounts made before that, and for accounts made by
    /// Google sign-in, which has no form.
    /// </summary>
    public DateTimeOffset? TermsAcceptedAt { get; set; }

    /// <summary>
    /// The account was sent a "confirm your e-mail" link at sign-up (password sign-ups since
    /// 2026-12-02). With <c>EmailConfirmed</c> false it is "pending": left out of the news list, and
    /// flagged to the admin before its business profile is published. False for accounts made
    /// before that (never asked, so never pending) and for Google sign-ins (confirmed by Google).
    /// </summary>
    public bool MustConfirmEmail { get; set; }
}
