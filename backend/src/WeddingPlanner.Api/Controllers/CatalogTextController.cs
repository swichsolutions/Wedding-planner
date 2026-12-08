using WeddingPlanner.Api.Dtos;
using WeddingPlanner.Domain.Entities;
using WeddingPlanner.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace WeddingPlanner.Api.Controllers;

/// <summary>
/// The public read side of the catalog pages' editorial text (<see cref="CatalogText"/>). The site
/// asks for it while it renders a catalog page, beside the list, so the answer is a single indexed
/// lookup kept for a minute: a page without a text is a 404 here, and the page then shows its
/// built-in lines.
/// </summary>
[ApiController]
[Route("api/catalog/text")]
public class CatalogTextController : ControllerBase
{
    private static readonly TimeSpan CacheFor = TimeSpan.FromSeconds(60);

    private readonly AppDbContext _db;
    private readonly IMemoryCache _cache;

    public CatalogTextController(AppDbContext db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    public static string CacheKey(CatalogTextScope scope, string key) => $"catalogtext:{(int)scope}:{key}";

    [HttpGet]
    public async Task<ActionResult<CatalogTextDto>> Get([FromQuery] string? scope, [FromQuery] string? key)
    {
        if (!CatalogTextRules.TryParseScope(scope, out var s)) return BadRequest(new { code = "invalid_scope" });
        var k = key?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!CatalogTextRules.IsValidKey(s, k)) return NotFound();

        var dto = await _cache.GetOrCreateAsync(CacheKey(s, k), async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = CacheFor;
            var row = await _db.CatalogTexts.AsNoTracking().FirstOrDefaultAsync(t => t.Scope == s && t.Key == k);
            return row is null ? null : ToDto(row);
        });
        return dto is null ? NotFound() : Ok(dto);
    }

    public static CatalogTextDto ToDto(CatalogText t) => new(
        CatalogTextRules.Key(t.Scope),
        t.Key,
        t.IntroKa,
        t.IntroEn,
        t.SeoTitleKa,
        t.SeoTitleEn,
        t.MetaDescriptionKa,
        t.MetaDescriptionEn,
        t.Faqs.Select(f => new CatalogFaqDto(f.QuestionKa, f.AnswerKa, f.QuestionEn, f.AnswerEn)).ToList(),
        t.UpdatedAt);
}
