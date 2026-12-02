using WeddingPlanner.Api.Auth;
using WeddingPlanner.Api.Dtos;
using WeddingPlanner.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace WeddingPlanner.Api.Controllers;

/// <summary>
/// "Confirm your e-mail" (<see cref="EmailConfirmation"/>): the link from the mail is opened, and a
/// signed-in account asks for the mail again.
/// </summary>
[ApiController]
public class EmailConfirmationController : ControllerBase
{
    private readonly UserManager<AppUser> _users;
    private readonly EmailConfirmation _confirmation;

    public EmailConfirmationController(UserManager<AppUser> users, EmailConfirmation confirmation)
    {
        _users = users;
        _confirmation = confirmation;
    }

    /// <summary>
    /// The link's target page posts what the link carried. No sign-in needed: the mail may be
    /// opened on another device. 204 also for an address that is confirmed already.
    /// </summary>
    [HttpPost("api/auth/confirm-email")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Confirm([FromBody] ConfirmEmailDto dto)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);
        return await _confirmation.ConfirmAsync(dto.UserId, dto.Token)
            ? NoContent()
            : BadRequest(new { code = "invalid_token" });
    }

    /// <summary>
    /// Sends the signed-in account its confirmation mail again (the reminder's button). 204 when
    /// there is nothing to confirm, 429 inside the one-minute pause between mails.
    /// </summary>
    [HttpPost("api/account/confirm-email")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Send([FromBody] SendConfirmEmailDto? dto)
    {
        var user = await _users.GetUserAsync(User);
        if (user is null) return Unauthorized();

        return await _confirmation.SendAsync(user, dto?.Lang) switch
        {
            EmailConfirmation.Sent.AlreadyConfirmed => NoContent(),
            EmailConfirmation.Sent.TooSoon => StatusCode(StatusCodes.Status429TooManyRequests, new { code = "too_soon" }),
            _ => Accepted(),
        };
    }
}
