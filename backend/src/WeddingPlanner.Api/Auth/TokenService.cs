using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using WeddingPlanner.Infrastructure.Identity;
using Microsoft.IdentityModel.Tokens;

namespace WeddingPlanner.Api.Auth;

/// <summary>
/// Issues signed JWTs carrying the user's id, email, roles, (for vendors) vendorId, and a
/// fingerprint of the account's security stamp (<see cref="StampClaim"/>).
/// </summary>
public class TokenService
{
    /// <summary>
    /// Identity gives the account a new security stamp whenever its password is set, changed, reset
    /// or removed. Every request compares this claim with the account (Program.cs), so any of those
    /// ends every earlier sign-in at once. Whoever changes a password must hand out a new token.
    /// </summary>
    public const string StampClaim = "stamp";

    private readonly IConfiguration _config;

    public TokenService(IConfiguration config) => _config = config;

    /// <summary>
    /// What <see cref="StampClaim"/> holds: a SHA-256, not the stamp itself, because anyone holding
    /// a token can read its claims.
    /// </summary>
    public static string StampOf(string? securityStamp) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(securityStamp ?? string.Empty))).ToLowerInvariant();

    public string Create(AppUser user, IList<string> roles)
    {
        var keyValue = _config["Jwt:Key"]
            ?? throw new InvalidOperationException("Jwt:Key is not configured.");
        var creds = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(keyValue)),
            SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(StampClaim, StampOf(user.SecurityStamp)),
        };
        if (user.VendorId is int vendorId)
            claims.Add(new Claim("vendorId", vendorId.ToString()));
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        var hours = double.TryParse(_config["Jwt:ExpireHours"], out var h) ? h : 72;
        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddHours(hours),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
