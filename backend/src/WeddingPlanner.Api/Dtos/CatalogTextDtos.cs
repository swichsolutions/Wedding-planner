using System.ComponentModel.DataAnnotations;

namespace WeddingPlanner.Api.Dtos;

public record CatalogFaqDto(string QuestionKa, string AnswerKa, string? QuestionEn, string? AnswerEn);

/// <summary>A catalog page's editorial text, as the site reads it.</summary>
public record CatalogTextDto(
    string Scope,
    string Key,
    string? IntroKa,
    string? IntroEn,
    string? SeoTitleKa,
    string? SeoTitleEn,
    string? MetaDescriptionKa,
    string? MetaDescriptionEn,
    IReadOnlyList<CatalogFaqDto> Faqs,
    DateTimeOffset UpdatedAt);

public record AdminCatalogTextRowDto(int Id, string Scope, string Key, bool HasIntro, int FaqCount, DateTimeOffset UpdatedAt);

public record AdminCatalogTextDto(
    int Id,
    string Scope,
    string Key,
    string? IntroKa,
    string? IntroEn,
    string? SeoTitleKa,
    string? SeoTitleEn,
    string? MetaDescriptionKa,
    string? MetaDescriptionEn,
    IReadOnlyList<CatalogFaqDto> Faqs,
    DateTimeOffset UpdatedAt,
    string? PublicPath);

/// <summary>Saved whole: the row for (Scope, Key) is made or replaced.</summary>
public class SaveCatalogTextDto
{
    /// <summary>group | category | category-city | city</summary>
    [Required, MaxLength(20)] public string Scope { get; set; } = string.Empty;
    [Required, MaxLength(250)] public string Key { get; set; } = string.Empty;
    [MaxLength(6000)] public string? IntroKa { get; set; }
    [MaxLength(6000)] public string? IntroEn { get; set; }
    [MaxLength(120)] public string? SeoTitleKa { get; set; }
    [MaxLength(120)] public string? SeoTitleEn { get; set; }
    [MaxLength(320)] public string? MetaDescriptionKa { get; set; }
    [MaxLength(320)] public string? MetaDescriptionEn { get; set; }
    [MaxLength(CatalogTextRules.MaxFaqs)] public List<SaveCatalogFaqDto>? Faqs { get; set; }
}

public class SaveCatalogFaqDto
{
    [Required, MaxLength(300)] public string QuestionKa { get; set; } = string.Empty;
    [Required, MaxLength(2000)] public string AnswerKa { get; set; } = string.Empty;
    [MaxLength(300)] public string? QuestionEn { get; set; }
    [MaxLength(2000)] public string? AnswerEn { get; set; }
}
