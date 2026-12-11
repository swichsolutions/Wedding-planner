using Microsoft.AspNetCore.Mvc;
using WeddingPlanner.Api.Search;
using WeddingPlanner.Infrastructure.Data;

namespace WeddingPlanner.Api.Controllers;

/// <summary>
/// The marks of the public pages whose data has changed (<see cref="PageChanges"/>). The site's
/// Worker asks for it before it serves a stored copy of a page, every few seconds while it has
/// visitors, so the answer comes from memory: the database is read only when a change is
/// waiting to be turned into addresses. Open to everyone: it says no more than the sitemap's
/// dates do. Never rate-limited: every request comes from Cloudflare's own addresses.
/// </summary>
[ApiController]
public class ChangesController : ControllerBase
{
    private readonly PageChanges _changes;
    private readonly AppDbContext _db;

    public ChangesController(PageChanges changes, AppDbContext db)
    {
        _changes = changes;
        _db = db;
    }

    /// <summary>
    /// <c>since</c> is the mark of every page not named in <c>paths</c>; <c>paths</c> gives the
    /// mark of each page changed since this process started, by its address on the site.
    /// </summary>
    [HttpGet("api/changes")]
    [ResponseCache(NoStore = true)]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var now = await _changes.CurrentAsync(_db, ct);
        return Ok(new { since = now.Since, paths = now.Paths });
    }
}
