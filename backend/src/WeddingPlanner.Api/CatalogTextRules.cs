using System.Text.RegularExpressions;
using WeddingPlanner.Domain.Entities;
using WeddingPlanner.Infrastructure.Data;

namespace WeddingPlanner.Api;

/// <summary>
/// Catalog text scopes as they appear in URLs and JSON, which keys name a page the site has, and
/// where that page is.
/// </summary>
public static class CatalogTextRules
{
    private static readonly Dictionary<string, CatalogTextScope> ScopesByKey = new()
    {
        ["group"] = CatalogTextScope.Group,
        ["category"] = CatalogTextScope.Category,
        ["category-city"] = CatalogTextScope.CategoryCity,
        ["city"] = CatalogTextScope.City,
    };

    private static readonly Regex Slug = new("^[a-z0-9]+(?:-[a-z0-9]+)*$", RegexOptions.Compiled);

    public const int MaxFaqs = 12;

    public static bool TryParseScope(string? key, out CatalogTextScope scope) =>
        ScopesByKey.TryGetValue(key?.Trim().ToLowerInvariant() ?? string.Empty, out scope);

    public static string Key(CatalogTextScope scope) => ScopesByKey.First(p => p.Value == scope).Key;

    /// <summary>
    /// The key names a page: a group's address segment, one of today's category slugs,
    /// "category/city" with such a category and a slug-shaped city, or a slug-shaped city.
    /// </summary>
    public static bool IsValidKey(CatalogTextScope scope, string key) => scope switch
    {
        CatalogTextScope.Group => SiteAddresses.GroupSlugs.Values.Contains(key),
        CatalogTextScope.Category => CategoryCatalog.Categories.Any(c => c.Slug == key),
        CatalogTextScope.CategoryCity => key.Split('/') is [var category, var city]
            && CategoryCatalog.Categories.Any(c => c.Slug == category) && Slug.IsMatch(city),
        CatalogTextScope.City => Slug.IsMatch(key),
        _ => false,
    };

    /// <summary>The page's address on the site; a city has no page of its own yet.</summary>
    public static string? PublicPath(CatalogTextScope scope, string key) =>
        scope == CatalogTextScope.City ? null : $"/{key}";
}
