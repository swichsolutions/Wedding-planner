using WeddingPlanner.Infrastructure.Data;

namespace WeddingPlanner.Api;

/// <summary>
/// Allowed values for the catalog's vendor attributes (design-system/PROPOSALS.md P2–P5,
/// approved 2026-10-21). Mirrored in the frontend's core/catalog.ts.
/// </summary>
public static class CatalogRules
{
    /// <summary>Tbilisi + regions (P4).</summary>
    public static readonly string[] Regions =
    {
        "tbilisi", "kakheti", "mtskheta-mtianeti", "imereti", "adjara", "kvemo-kartli", "shida-kartli",
        "samtskhe-javakheti", "samegrelo-zemo-svaneti", "guria", "racha-lechkhumi",
    };

    /// <summary>
    /// City slug (<see cref="Slugs.From"/>) → region, for vendors who have a city but never chose
    /// a region: the region filter finds them through this. Only places that belong to one region
    /// without doubt; both spellings where the Georgian and the English name give different slugs.
    /// </summary>
    private static readonly Dictionary<string, string> CityRegions = new()
    {
        ["tbilisi"] = "tbilisi",
        ["batumi"] = "adjara", ["kobuleti"] = "adjara", ["qobuleti"] = "adjara",
        ["kutaisi"] = "imereti", ["qutaisi"] = "imereti", ["zestaponi"] = "imereti",
        ["tskaltubo"] = "imereti", ["tsqaltubo"] = "imereti",
        ["telavi"] = "kakheti", ["sighnaghi"] = "kakheti", ["signagi"] = "kakheti", ["kvareli"] = "kakheti",
        ["qvareli"] = "kakheti", ["gurjaani"] = "kakheti", ["lagodekhi"] = "kakheti", ["sagarejo"] = "kakheti",
        ["tsinandali"] = "kakheti",
        ["mtskheta"] = "mtskheta-mtianeti", ["dusheti"] = "mtskheta-mtianeti", ["gudauri"] = "mtskheta-mtianeti",
        ["stepantsminda"] = "mtskheta-mtianeti", ["kazbegi"] = "mtskheta-mtianeti", ["qazbegi"] = "mtskheta-mtianeti",
        ["rustavi"] = "kvemo-kartli", ["marneuli"] = "kvemo-kartli", ["bolnisi"] = "kvemo-kartli",
        ["gori"] = "shida-kartli", ["khashuri"] = "shida-kartli",
        ["akhaltsikhe"] = "samtskhe-javakheti", ["borjomi"] = "samtskhe-javakheti", ["bakuriani"] = "samtskhe-javakheti",
        ["zugdidi"] = "samegrelo-zemo-svaneti", ["poti"] = "samegrelo-zemo-svaneti", ["mestia"] = "samegrelo-zemo-svaneti",
        ["ozurgeti"] = "guria",
        ["ambrolauri"] = "racha-lechkhumi", ["oni"] = "racha-lechkhumi",
    };

    /// <summary>The city slugs known to lie in a region (an array, so a query can use Contains).</summary>
    public static string[] CitySlugsIn(string region) =>
        CityRegions.Where(c => c.Value == region).Select(c => c.Key).ToArray();

    /// <summary>What a price is for (P2).</summary>
    public static readonly string[] PriceUnits = { "event", "guest", "hour", "kg", "item" };

    /// <summary>Venues and catering price per guest, cakes per kilo, everyone else per event.</summary>
    public static string DefaultPriceUnit(string group) => group switch
    {
        "venues" => "guest",
        "cake" => "kg",
        _ => "event",
    };

    /// <summary>Styles (P3) and the groups that use them; "documentary" is photo/video only.</summary>
    public static readonly string[] Styles =
        { "classic", "modern", "minimalist", "rustic", "traditional", "romantic", "boho", "documentary" };
    public static readonly string[] StyleGroups = { "photo", "decor" };

    /// <summary>
    /// Group-specific features (P2's filters). A venue's last four are services it brings
    /// (2026-12-11): the site lists them under „ასევე სთავაზობს" and does not filter by them
    /// (SERVICE_FEATURES in core/catalog.ts).
    /// </summary>
    public static readonly Dictionary<string, string[]> Features = new()
    {
        ["venues"] = new[] { "accommodation", "parking", "staff", "lighting", "sound", "coordinator" },
        ["photo"] = new[] { "drone", "album", "sameDayEdit" },
        ["decor"] = Array.Empty<string>(),
        ["music"] = new[] { "folk", "pop", "jazz", "classical", "electronic" },
        ["cake"] = new[] { "delivery" },
        ["attire"] = new[] { "sale", "rental" },
        ["accessories"] = Array.Empty<string>(),
        ["beauty"] = new[] { "comesToYou" },
        ["cars"] = Array.Empty<string>(),
        ["other"] = Array.Empty<string>(),
    };

    /// <summary>
    /// Services one category may tick on top of its group's list (Beka, 2026-12-11): sound and
    /// lighting for equipment rental and for bands and DJs. Sound and lighting are not a category of
    /// their own (no large wedding site has one); a business that does only that registers as a
    /// rental. A band or DJ also ticks „აპარატურა" (equipment): it comes with its own gear.
    /// Listed under „ასევე სთავაზობს" like a venue's services, and not filters either.
    /// Mirrored by CATEGORY_SERVICES in core/catalog.ts.
    /// </summary>
    public static readonly Dictionary<string, string[]> CategoryServices = new()
    {
        ["inventari"] = new[] { "lighting", "sound" },
        ["musika"] = new[] { "lighting", "sound", "equipment" },
    };

    /// <summary>
    /// Features one category is asked for that are not services (Beka, 2026-12-14): they describe
    /// the work, the profile lists them under „დამატებით", and the catalog filters by them. A car
    /// rental says whether its cars come with a driver, without one, or both: two boxes, because a
    /// box left empty must mean "not offered", never "the other one". Car decoration, the group's
    /// other category, is not asked; a business that also offers cars is (<see cref="AllowedFor"/>).
    /// Mirrored by CATEGORY_EXTRAS in core/catalog.ts.
    /// </summary>
    public static readonly Dictionary<string, string[]> CategoryExtras = new()
    {
        ["transporti"] = new[] { "withDriver", "selfDrive" },
    };

    /// <summary>Every feature the catalog may filter by (the list's ?features=).</summary>
    public static readonly string[] FilterFeatures =
        Features.Values.SelectMany(f => f).Concat(CategoryExtras.Values.SelectMany(f => f)).Distinct().ToArray();

    /// <summary>
    /// What a business of this category may tick: its group's list, its category's own services
    /// and extras, then the extras of the categories it also offers (a car decorator that also
    /// rents cars is found on the cars' page, so it says whether they come with a driver).
    /// </summary>
    public static string[] AllowedFor(string group, string categorySlug, IEnumerable<string>? alsoOffers = null) =>
        (Features.GetValueOrDefault(group) ?? Array.Empty<string>())
            .Concat(CategoryServices.GetValueOrDefault(categorySlug) ?? Array.Empty<string>())
            .Concat(new[] { categorySlug }.Concat(alsoOffers ?? Array.Empty<string>())
                .SelectMany(c => CategoryExtras.GetValueOrDefault(c) ?? Array.Empty<string>()))
            .Distinct()
            .ToArray();

    /// <summary>
    /// "Also offers" categories that are a line on the profile and nothing more (Beka, 2026-12-11).
    /// A venue that ticks „კვება და ქეითერინგი" serves food in its own hall; it is not a caterer, so
    /// the catering page does not list it. Every other offer still lists the business under that
    /// category (a photographer who films is found among videographers).
    /// </summary>
    public static readonly string[] ProfileOnlyOffers = { "keiteringi" };

    /// <summary>
    /// The categories of a group that list a business ticking them under "also offers": the
    /// group's own, without the profile-only ones. Used where a group's page gathers businesses
    /// from other groups (2026-12-24).
    /// </summary>
    public static string[] ListedCategoriesOf(string group) =>
        CategoryCatalog.Categories
            .Where(c => c.Group == group && !ProfileOnlyOffers.Contains(c.Slug))
            .Select(c => c.Slug)
            .ToArray();

    /// <summary>The group a catalog category belongs to, or null for a slug the catalog does not know.</summary>
    public static string? GroupOf(string categorySlug)
    {
        foreach (var c in CategoryCatalog.Categories)
            if (c.Slug == categorySlug) return c.Group;
        return null;
    }

    public static readonly string[] Settings = { "indoor", "outdoor", "both" };
    public static readonly string[] VenueTypes = { "restaurant", "hall", "openAir", "winery", "hotel", "villa" };
    public static readonly string[] TravelPolicies = { "included", "extra", "none" };

    public const int MaxPackages = 5;

    /// <summary>Keep only known, distinct values (in the given order).</summary>
    public static List<string> Clean(IEnumerable<string>? values, IReadOnlyCollection<string> allowed) =>
        (values ?? Enumerable.Empty<string>())
            .Select(v => v?.Trim() ?? string.Empty)
            .Where(allowed.Contains)
            .Distinct()
            .ToList();

    public static string? OneOf(string? value, IReadOnlyCollection<string> allowed) =>
        value is not null && allowed.Contains(value.Trim()) ? value.Trim() : null;
}
