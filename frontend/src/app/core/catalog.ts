// The catalog's taxonomy and vendor attributes (design-system/PROPOSALS.md P1–P5, approved
// 2026-10-21). Mirrors CategoryCatalog + CatalogRules in the API. Labels are i18n keys.

/** Build a stable Unsplash placeholder URL. Replace with real imagery later. */
export const img = (id: string, w: number): string =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

/** The 10 catalog groups — the catalog's navigation (wedding cars added 2026-12-02). */
export type GroupKey = 'venues' | 'photo' | 'decor' | 'music' | 'cake' | 'attire' | 'accessories' | 'beauty' | 'cars' | 'other';
export const GROUPS: GroupKey[] = ['venues', 'photo', 'decor', 'music', 'cake', 'attire', 'accessories', 'beauty', 'cars', 'other'];

export interface CategoryRef {
  slug: string;
  key: string; // i18n key, e.g. 'category.photographer'
  group: GroupKey;
  img?: string;
}

export interface CityRef {
  name: string; // Georgian display name
  slug: string;
}

/** Every category (sub-type), in the catalog's order. Existing slugs are live URLs — never change them. */
export const CATEGORIES: CategoryRef[] = [
  { slug: 'darbazi', key: 'category.venue', group: 'venues', img: img('photo-1519167758481-83f550bb49b3', 600) },
  { slug: 'keiteringi', key: 'category.catering', group: 'venues' },
  { slug: 'khelis-motseris-sivrtse', key: 'category.civilVenue', group: 'venues' },
  { slug: 'fotografi', key: 'category.photographer', group: 'photo', img: img('photo-1606216794074-735e91aa2c92', 600) },
  { slug: 'videografi', key: 'category.videographer', group: 'photo', img: img('photo-1492691527719-9d1e07e534b4', 600) },
  { slug: 'dekori', key: 'category.decor', group: 'decor', img: img('photo-1478146896981-b80fe463b330', 600) },
  { slug: 'floristi', key: 'category.florist', group: 'decor', img: img('photo-1507504031003-b417219a0fde', 600) },
  { slug: 'inventari', key: 'category.rental', group: 'decor' },
  { slug: 'musika', key: 'category.music', group: 'music', img: img('photo-1511671782779-c97d3d27a1d4', 600) },
  { slug: 'tamada', key: 'category.tamada', group: 'music' },
  { slug: 'tsamqvani', key: 'category.host', group: 'music' },
  { slug: 'gasartobi', key: 'category.entertainment', group: 'music' },
  { slug: 'torti', key: 'category.cake', group: 'cake', img: img('photo-1535254973040-607b474cb50d', 600) },
  { slug: 'tkbileuli', key: 'category.desserts', group: 'cake' },
  { slug: 'kaba', key: 'category.dress', group: 'attire', img: img('photo-1594552072238-b8a33785b261', 600) },
  { slug: 'kostiumi', key: 'category.suit', group: 'attire', img: img('photo-1507679799987-c73779587ccf', 600) },
  { slug: 'pekhsatsmeli', key: 'category.shoes', group: 'attire' },
  { slug: 'aksesuarebi', key: 'category.accessories', group: 'accessories' },
  { slug: 'bechdebi', key: 'category.rings', group: 'accessories', img: img('photo-1515934751635-c81c6bc9a2d8', 600) },
  { slug: 'makiaji', key: 'category.makeup', group: 'beauty', img: img('photo-1487412947147-5cebf100ffc2', 600) },
  { slug: 'tmis-stili', key: 'category.hair', group: 'beauty', img: img('photo-1560066984-138dadb4c035', 600) },
  { slug: 'manikiuri', key: 'category.nails', group: 'beauty', img: img('photo-1632345031435-8727f6897d53', 600) },
  { slug: 'saloni', key: 'category.salon', group: 'beauty' },
  { slug: 'movla', key: 'category.care', group: 'beauty' },
  // transport became the wedding cars group's „მანქანა“ (2026-12-02); its slug stays, a live URL
  { slug: 'transporti', key: 'category.transport', group: 'cars', img: img('photo-1533473359331-0135ef1b58bf', 600) },
  { slug: 'manqanis-gaformeba', key: 'category.carDecor', group: 'cars' },
  { slug: 'bechduri-mosatsvevebi', key: 'category.printedInvitations', group: 'other' },
  { slug: 'koordinatori', key: 'category.coordinator', group: 'other' },
];

export const CITIES: CityRef[] = [
  { name: 'თბილისი', slug: 'tbilisi' },
  { name: 'ბათუმი', slug: 'batumi' },
  { name: 'ქუთაისი', slug: 'kutaisi' },
  { name: 'რუსთავი', slug: 'rustavi' },
  { name: 'თელავი', slug: 'telavi' },
];

/** Tbilisi + regions (P4). Labels: catalog.regions.<key>. */
export const REGIONS = [
  'tbilisi', 'kakheti', 'mtskheta-mtianeti', 'imereti', 'adjara', 'kvemo-kartli', 'shida-kartli',
  'samtskhe-javakheti', 'samegrelo-zemo-svaneti', 'guria', 'racha-lechkhumi',
];

/** What a price is for (P2). Labels: catalog.units.<key> (long) and catalog.per.<key> (after a price). */
export type PriceUnit = 'event' | 'guest' | 'hour' | 'kg' | 'item';
export const PRICE_UNITS: PriceUnit[] = ['event', 'guest', 'hour', 'kg', 'item'];

/**
 * Styles (P3): "documentary" is photo/video only.
 * No group offers them since 2026-12-13 (Beka): photo/video and decor had the „სტილი" filter, the
 * profile's „სტილი" line and the dashboard's boxes, and he took all three off. The list is empty
 * for that reason, not by mistake. What businesses ticked stays stored (the API keeps it and the
 * dashboard sends it back unchanged), so putting 'photo' and 'decor' back here brings all three
 * back with their answers.
 */
export const STYLES = ['classic', 'modern', 'minimalist', 'rustic', 'traditional', 'romantic', 'boho', 'documentary'];
export const STYLE_GROUPS: GroupKey[] = [];
export const stylesFor = (group: GroupKey): string[] =>
  STYLE_GROUPS.includes(group) ? STYLES.filter((s) => s !== 'documentary' || group === 'photo') : [];

/** Group-specific features (P2). Labels: catalog.features.<key>. */
export const FEATURES: Record<GroupKey, string[]> = {
  venues: ['accommodation', 'parking', 'staff', 'lighting', 'sound', 'coordinator'],
  photo: ['drone', 'album', 'sameDayEdit'],
  decor: [],
  music: ['folk', 'pop', 'jazz', 'classical', 'electronic'],
  cake: ['delivery'],
  attire: ['sale', 'rental'],
  accessories: [],
  beauty: ['comesToYou'],
  cars: [],
  other: [],
};

/**
 * Features that are services a venue brings, not things the place has (2026-12-11): staff,
 * lighting, sound, a coordinator. A profile lists them under „ასევე სთავაზობს", after the
 * categories the business also offers, and the dashboard asks for them there; parking and rooms
 * stay under „დამატებით". They are not catalog filters: no venue had ticked one when they were
 * added, and a filter that finds nothing is worse than none.
 * The list is every service any business may tick, in the order they are shown; which of them a
 * business is asked for depends on its group (FEATURES) and its category (CATEGORY_SERVICES).
 * „აპარატურა" (equipment) is a band's or DJ's alone.
 */
export const SERVICE_FEATURES = ['staff', 'lighting', 'sound', 'equipment', 'coordinator'];

/**
 * Services one category may tick on top of its group's features (Beka, 2026-12-11): sound and
 * lighting for equipment rental and for bands and DJs. Sound and lighting are not a category of
 * their own (The Knot, Zola and the rest have none: a venue, a DJ or a rental company brings them);
 * a business that does only that registers as a rental and ticks both. A band or DJ also ticks
 * „აპარატურა" (his word, the same day): it comes with its own gear. Mirrors
 * CatalogRules.CategoryServices in the API, which drops any other value on save.
 */
export const CATEGORY_SERVICES: Record<string, string[]> = {
  inventari: ['lighting', 'sound'],
  musika: ['lighting', 'sound', 'equipment'],
};

/**
 * Features one category is asked for that are not services (Beka, 2026-12-14): they describe the
 * work, a profile lists them under „დამატებით", and the catalog filters by them. A car rental says
 * whether its cars come with a driver, without one, or both: two boxes, because a box left empty
 * must mean "not offered", never "the other one". In the catalog the pair is one chip, „მძღოლი",
 * with the two as its choices (DRIVER_OPTIONS). Car decoration, the group's other category, is
 * not asked; a business that also offers cars is (`extrasFor`). Mirrors CatalogRules.CategoryExtras
 * in the API, which drops any other value on save.
 */
export const CATEGORY_EXTRAS: Record<string, string[]> = {
  transporti: ['withDriver', 'selfDrive'],
};

/**
 * The catalog's „მძღოლი" chip: one of the two, never both (every feature in the list's filter must
 * be ticked, so two would find only the rentals that offer both). Shown on the cars' page and on
 * their group's, not on car decoration's.
 */
export const DRIVER_CATEGORY = 'transporti';
export const DRIVER_OPTIONS = CATEGORY_EXTRAS[DRIVER_CATEGORY];

/** Everything a business of this category may tick: its group's features, then its category's own services and extras. */
export const featuresFor = (slug: string): string[] => {
  const group = CATEGORIES.find((c) => c.slug === slug)?.group;
  return [...new Set([...(group ? FEATURES[group] : []), ...(CATEGORY_SERVICES[slug] ?? []), ...(CATEGORY_EXTRAS[slug] ?? [])])];
};

/**
 * A business's „დამატებით" boxes: its group's extras, then those of its own category and of the
 * categories it also offers (a car decorator that also rents cars is listed on the cars' page, so
 * it says whether they come with a driver). The API allows the same (CatalogRules.AllowedFor).
 */
export const extrasFor = (slug: string, alsoOffers: readonly string[] = []): string[] => {
  const group = groupOf(slug);
  const own = [slug, ...alsoOffers].flatMap((c) => CATEGORY_EXTRAS[c] ?? []);
  return [...new Set([...(group ? extrasIn(group) : []), ...own])];
};

/** A business's features that are services, in the list's own order (not the order they were ticked in). */
export const servicesAmong = (features: readonly string[]): string[] =>
  SERVICE_FEATURES.filter((f) => features.includes(f));

/** A group's features that describe the place or the work: the dashboard's „დამატებით" and the catalog's on/off filters. */
export const extrasIn = (group: GroupKey): string[] => FEATURES[group].filter((f) => !SERVICE_FEATURES.includes(f));

export const SETTINGS = ['indoor', 'outdoor', 'both'];
/** Mirrors CatalogRules.VenueTypes in the API, which drops any other value (villa added 2026-12-02). */
export const VENUE_TYPES = ['restaurant', 'hall', 'openAir', 'winery', 'hotel', 'villa'];
export const TRAVEL_POLICIES = ['included', 'extra', 'none'];
/** Guest-capacity buckets for the venue filter (keys the API understands). */
export const GUEST_BUCKETS = ['100', '200', '350', '350plus'];

/**
 * Each group's page address (2026-11-13): one segment, the group's Georgian name in Latin letters
 * with the letter table of the API's Slugs.cs, e.g. /foto-da-video (ფ is "f", as in the category
 * slugs fotografi and floristi). The catalog root stays /vendors and a category's page is /<its
 * slug>. Live URLs: never change one without a redirect. The API's sitemap lists the same ten
 * (SiteAddresses.cs): keep the two equal.
 */
export const GROUP_SLUGS: Record<GroupKey, string> = {
  venues: 'sivrtseebi-da-kveba',
  photo: 'foto-da-video',
  decor: 'dekori-da-qvavilebi',
  music: 'musika-da-gartoba',
  cake: 'torti-da-tkbileuli',
  attire: 'samosi',
  accessories: 'aqsesuarebi',
  beauty: 'silamaze-da-momzadeba',
  cars: 'saqortsilo-manqanebi',
  other: 'skhva-momsakhurebebi',
};

export const groupBySlug = (slug: string | null | undefined): GroupKey | undefined =>
  GROUPS.find((g) => GROUP_SLUGS[g] === slug);

export const isCategory = (slug: string | null | undefined): boolean => CATEGORIES.some((c) => c.slug === slug);

/** A group's page; the whole catalog without one. */
export const groupPath = (group: GroupKey | null | undefined): string =>
  group && GROUP_SLUGS[group] ? `/${GROUP_SLUGS[group]}` : '/vendors';

/** A category's page; the whole catalog for a slug that has none (retired, or a couple's own budget line). */
export const categoryPath = (slug: string | null | undefined): string =>
  slug && isCategory(slug) ? `/${slug}` : '/vendors';

export const categoriesIn = (group: GroupKey): CategoryRef[] => CATEGORIES.filter((c) => c.group === group);

export const groupOf = (slug: string): GroupKey | undefined => CATEGORIES.find((c) => c.slug === slug)?.group;

/** Categories taken out of the catalog; older saved services and budget rows still name them. */
const RETIRED: Record<string, string> = { gantavseba: 'category.accommodation' };

export const categoryKey = (slug: string): string =>
  CATEGORIES.find((c) => c.slug === slug)?.key ?? RETIRED[slug] ?? slug;

/**
 * A category named as something a business also offers. A venue with a kitchen offers „კვება და
 * ქეითერინგი" (Beka, 2026-12-11); the category itself, its page and its address stay „ქეითერინგი".
 * That offer is a line on the profile only: the API keeps such a venue off the catering page
 * (CatalogRules.ProfileOnlyOffers), which lists caterers alone.
 */
const OFFERED_AS: Record<string, string> = { keiteringi: 'catalog.offers.catering' };

/**
 * Offers that are a line on the profile only (CatalogRules.ProfileOnlyOffers in the API). Since
 * 2026-12-24 a business may tick a category of any group under „ასევე სთავაზობ"; these stay with
 * their own group (a venue's catering means nothing on a decorator).
 */
export const PROFILE_ONLY_OFFERS: readonly string[] = ['keiteringi'];

export const offerKey = (slug: string): string => OFFERED_AS[slug] ?? categoryKey(slug);

export const cityName = (slug: string): string =>
  CITIES.find((c) => c.slug === slug)?.name ?? slug;

/** Venues and catering price per guest, cakes per kilo, everyone else per event (API default too). */
export const defaultUnit = (group: GroupKey | undefined): PriceUnit =>
  group === 'venues' ? 'guest' : group === 'cake' ? 'kg' : 'event';

/**
 * A package's unit as its form holds it. The dropdown's first, empty option stands for the unit
 * the package takes from its profile (`inherited`), so a package saved with that same unit
 * shows as the empty option, and its unit isn't listed a second time (2026-12-02).
 */
export const packageOwnUnit = (saved: string | null | undefined, inherited: string): string =>
  saved && saved !== inherited ? saved : '';

/**
 * The units a package's dropdown lists after its empty option, which already names `inherited`.
 * `own` (the package's current value) is always listed, so a selected unit never goes missing.
 */
export const packageUnitOptions = (inherited: string, own: string): PriceUnit[] =>
  PRICE_UNITS.filter((u) => u !== inherited || u === own);
