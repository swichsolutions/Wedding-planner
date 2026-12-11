using WeddingPlanner.Api.Auth;
using WeddingPlanner.Api.Dtos;
using WeddingPlanner.Api.Email;
using WeddingPlanner.Api.Planning;
using WeddingPlanner.Domain.Entities;
using WeddingPlanner.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace WeddingPlanner.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MessagesController : ControllerBase
{
    /// <summary>
    /// How many messages one plan may send in a day. A couple choosing a photographer writes to
    /// ten in an evening and never gets near it; an account made to spam stops here, whatever
    /// address it comes from (the "messages" rate limit only counts per address).
    /// </summary>
    public const int DailyLimit = 30;

    private readonly AppDbContext _db;
    private readonly CoupleScope _couple;
    private readonly EmailOutbox _outbox;
    private readonly IConfiguration _config;
    private readonly ILogger<MessagesController> _logger;

    public MessagesController(
        AppDbContext db, CoupleScope couple, EmailOutbox outbox, IConfiguration config,
        ILogger<MessagesController> logger)
    {
        _db = db;
        _couple = couple;
        _outbox = outbox;
        _config = config;
        _logger = logger;
    }

    /// <summary>
    /// Couple → vendor message from the form on a profile. A couple's account is required
    /// (2026-12-11, Beka): open to everyone, the form let any script or passer-by write, and what a
    /// business gets must be a real lead. Calling stays open; businesses and the admin don't write.
    /// The site asks for the account at the form's last step (contact-form.ts); this is what
    /// makes it true for anyone who posts here directly.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = Roles.Couple)]
    [EnableRateLimiting("messages")]
    public async Task<IActionResult> Create([FromBody] CreateMessageDto dto)
    {
        if (!ModelState.IsValid)
            return ValidationProblem(ModelState);
        if (await _couple.IdAsync() is not int coupleId)
            return Forbid();

        // Require at least one way to reply.
        if (string.IsNullOrWhiteSpace(dto.SenderEmail) && string.IsNullOrWhiteSpace(dto.SenderPhone))
            return BadRequest("Provide an email or phone so the vendor can reply.");

        var vendor = await _db.Vendors
            .Where(v => v.Id == dto.VendorId && v.IsApproved)
            .Select(v => new { v.Name, HasOwner = _db.Users.Any(u => u.VendorId == v.Id) })
            .FirstOrDefaultAsync();
        if (vendor is null)
            return NotFound();
        // An admin-added profile has no account to read the inbox yet: a message would go unread.
        if (!vendor.HasOwner)
            return Conflict("This vendor doesn't take messages here yet. Use their phone or links.");

        var dayAgo = DateTimeOffset.UtcNow.AddDays(-1);
        if (await _db.Messages.CountAsync(m => m.CoupleId == coupleId && m.CreatedAt > dayAgo) >= DailyLimit)
            return StatusCode(StatusCodes.Status429TooManyRequests, "Too many messages today. Try again tomorrow.");

        var message = new Message
        {
            CoupleId = coupleId,
            VendorId = dto.VendorId,
            SenderName = dto.SenderName?.Trim(),
            SenderEmail = dto.SenderEmail?.Trim(),
            SenderPhone = dto.SenderPhone?.Trim(),
            Body = dto.Body.Trim(),
            CreatedAt = DateTimeOffset.UtcNow,
        };
        _db.Messages.Add(message);

        await _db.SaveChangesAsync();

        // Silent engagement tracking (CLAUDE.md §5). Atomic upsert (no first-two-of-the-day
        // race), and best-effort AFTER the save — a stats hiccup must never lose the message.
        try
        {
            await VendorStatTracking.IncrementAsync(_db, dto.VendorId, messages: 1);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "VendorStat message increment failed for vendor {VendorId}", dto.VendorId);
        }

        // The same goes for the notice: the message is in the inbox whether or not a mail leaves.
        try
        {
            await NotifyOwnerAsync(message, vendor.Name);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "New-message notice failed for vendor {VendorId}", dto.VendorId);
        }

        return StatusCode(StatusCodes.Status201Created);
    }

    /// <summary>
    /// Tells the business by e-mail that a message came (NewMessageEmail: a notice and a link, never
    /// the text). It goes to the account that manages the profile, confirmed address or not, and is
    /// left out while an earlier message of the last half hour still waits unread. Only earlier
    /// ones are looked at (a lower id): two messages saved in the same moment would otherwise each
    /// see the other and neither would bring a mail.
    /// </summary>
    private async Task NotifyOwnerAsync(Message message, string vendorName)
    {
        var since = message.CreatedAt - NewMessageEmail.QuietAfterUnread;
        var earlierWaits = await _db.Messages.AnyAsync(m =>
            m.VendorId == message.VendorId && m.Id < message.Id && !m.IsRead && m.CreatedAt > since);
        if (earlierWaits)
            return;

        var owners = await _db.Users
            .Where(u => u.VendorId == message.VendorId && u.Email != null && u.Email != "")
            .Select(u => u.Email!)
            .ToListAsync();

        var link = NewMessageEmail.InboxLink(SiteLinks.FrontendOrigin(_config));
        var brand = SiteLinks.Brand(_config);
        foreach (var to in owners.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            if (!_outbox.TryEnqueue(NewMessageEmail.Build(to, link, vendorName, brand)))
                _logger.LogError("Email outbox is full; a new-message notice for vendor {VendorId} was dropped.", message.VendorId);
        }
    }
}
