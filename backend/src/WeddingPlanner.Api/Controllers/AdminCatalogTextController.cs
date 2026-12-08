using WeddingPlanner.Api.Auth;
using WeddingPlanner.Api.Dtos;
using WeddingPlanner.Api.Search;
using WeddingPlanner.Domain.Entities;
using WeddingPlanner.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace WeddingPlanner.Api.Controllers;

/// <summary>
/// The admin's editor for the catalog pages' text (<see cref="CatalogText"/>): one row per page,
/// saved whole. A save or a delete drops the public cache entry and tells the search engines the
/// page changed. Errors carry a short code the admin UI localizes.
/// </summary>
[ApiController]
[Route("api/admin/catalog-text")]
[Authorize(Roles = Roles.Admin)]
public class AdminCatalogTextController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IMemoryCache _cache;
    private readonly IndexNowQueue _indexNow;

    public AdminCatalogTextController(AppDbContext db, IMemoryCache cache, IndexNowQueue indexNow)
    {
        _db = db;
        _cache = cache;
        _indexNow = indexNow;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<AdminCatalogTextRowDto>>> List()
    {
        var rows = await _db.CatalogTexts.AsNoTracking().OrderBy(t => t.Scope).ThenBy(t => t.Key).ToListAsync();
        return Ok(rows.Select(t => new AdminCatalogTextRowDto(
            t.Id, CatalogTextRules.Key(t.Scope), t.Key, t.IntroKa is not null, t.Faqs.Count, t.UpdatedAt)));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminCatalogTextDto>> Get(int id)
    {
        var row = await _db.CatalogTexts.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id);
        return row is null ? NotFound() : Ok(ToDto(row));
    }

    /// <summary>Makes or replaces the text of the page (Scope, Key) names.</summary>
    [HttpPut]
    public async Task<ActionResult<AdminCatalogTextDto>> Save([FromBody] SaveCatalogTextDto dto)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);
        if (!CatalogTextRules.TryParseScope(dto.Scope, out var scope)) return Fail("invalid_scope");
        var key = dto.Key.Trim().ToLowerInvariant();
        if (!CatalogTextRules.IsValidKey(scope, key)) return Fail("invalid_key");

        var faqs = new List<CatalogFaq>();
        foreach (var f in dto.Faqs ?? new List<SaveCatalogFaqDto>())
        {
            if (string.IsNullOrWhiteSpace(f.QuestionKa) || string.IsNullOrWhiteSpace(f.AnswerKa)) return Fail("invalid_faq");
            faqs.Add(new CatalogFaq
            {
                QuestionKa = f.QuestionKa.Trim(),
                AnswerKa = f.AnswerKa.Trim(),
                QuestionEn = Clean(f.QuestionEn),
                AnswerEn = Clean(f.AnswerEn),
            });
        }

        var row = await _db.CatalogTexts.FirstOrDefaultAsync(t => t.Scope == scope && t.Key == key);
        var isNew = row is null;
        row ??= new CatalogText { Scope = scope, Key = key };
        row.IntroKa = Clean(dto.IntroKa);
        row.IntroEn = Clean(dto.IntroEn);
        row.SeoTitleKa = Clean(dto.SeoTitleKa);
        row.SeoTitleEn = Clean(dto.SeoTitleEn);
        row.MetaDescriptionKa = Clean(dto.MetaDescriptionKa);
        row.MetaDescriptionEn = Clean(dto.MetaDescriptionEn);
        row.Faqs = faqs;
        row.UpdatedAt = DateTimeOffset.UtcNow;
        if (isNew) _db.CatalogTexts.Add(row);
        await _db.SaveChangesAsync();

        Changed(scope, key);
        return Ok(ToDto(row));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var row = await _db.CatalogTexts.FirstOrDefaultAsync(t => t.Id == id);
        if (row is null) return NotFound();
        _db.CatalogTexts.Remove(row);
        await _db.SaveChangesAsync();
        Changed(row.Scope, row.Key);
        return NoContent();
    }

    /// <summary>The page reads differently now: the public cache forgets it, the engines hear of it.</summary>
    private void Changed(CatalogTextScope scope, string key)
    {
        _cache.Remove(CatalogTextController.CacheKey(scope, key));
        _indexNow.Paths(IndexNowPaths.ForCatalogText(scope, key));
    }

    private static AdminCatalogTextDto ToDto(CatalogText t) => new(
        t.Id,
        CatalogTextRules.Key(t.Scope),
        t.Key,
        t.IntroKa,
        t.IntroEn,
        t.SeoTitleKa,
        t.SeoTitleEn,
        t.MetaDescriptionKa,
        t.MetaDescriptionEn,
        t.Faqs.Select(f => new CatalogFaqDto(f.QuestionKa, f.AnswerKa, f.QuestionEn, f.AnswerEn)).ToList(),
        t.UpdatedAt,
        CatalogTextRules.PublicPath(t.Scope, t.Key));

    private ObjectResult Fail(string code) => StatusCode(StatusCodes.Status400BadRequest, new { code });

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
