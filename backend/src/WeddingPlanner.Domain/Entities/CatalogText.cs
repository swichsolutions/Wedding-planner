namespace WeddingPlanner.Domain.Entities;

/// <summary>Which catalog page a text belongs to; the key names the page.</summary>
public enum CatalogTextScope
{
    /// <summary>A group's page (/foto-da-video): the key is the group's address segment.</summary>
    Group = 0,
    /// <summary>A category's page (/fotografi): the key is the category slug.</summary>
    Category = 1,
    /// <summary>A category in one city (/fotografi/tbilisi): the key is "fotografi/tbilisi".</summary>
    CategoryCity = 2,
    /// <summary>A city, for a page that may come one day: the key is the city slug. Shown nowhere yet.</summary>
    City = 3,
}

/// <summary>
/// The editorial text of a catalog page, written in the admin panel: an intro under the heading,
/// a few questions with their answers, and the page's own title and description for search
/// engines. Without it a catalog page has only its list, and until 2026-12-08 all 39 of them
/// opened with one shared sentence, which search engines read as one thin page repeated.
/// Georgian is the page's language; the English fields are optional.
/// </summary>
public class CatalogText
{
    public int Id { get; set; }
    public CatalogTextScope Scope { get; set; }

    /// <summary>The page's address segment(s), see <see cref="CatalogTextScope"/>. Unique with Scope.</summary>
    public string Key { get; set; } = string.Empty;

    /// <summary>Markdown, some 60–150 words: what the page offers, what to look at when choosing, when to book.</summary>
    public string? IntroKa { get; set; }
    public string? IntroEn { get; set; }

    /// <summary>The page's title in search results, without the brand (added where it fits). The heading stays.</summary>
    public string? SeoTitleKa { get; set; }
    public string? SeoTitleEn { get; set; }

    public string? MetaDescriptionKa { get; set; }
    public string? MetaDescriptionEn { get; set; }

    /// <summary>The questions couples ask about this kind of service, in order; one JSON column.</summary>
    public List<CatalogFaq> Faqs { get; set; } = new();

    public DateTimeOffset UpdatedAt { get; set; }
}

/// <summary>One question and its answer on a catalog page (owned by <see cref="CatalogText"/>, kept as JSON).</summary>
public class CatalogFaq
{
    public string QuestionKa { get; set; } = string.Empty;
    public string AnswerKa { get; set; } = string.Empty;
    public string? QuestionEn { get; set; }
    public string? AnswerEn { get; set; }
}
