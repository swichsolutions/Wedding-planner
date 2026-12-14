import { describe, expect, it } from 'vitest';

import {
  CATEGORIES,
  CATEGORY_EXTRAS,
  CATEGORY_SERVICES,
  DRIVER_CATEGORY,
  DRIVER_OPTIONS,
  CITIES,
  FEATURES,
  GROUPS,
  PRICE_UNITS,
  REGIONS,
  SERVICE_FEATURES,
  SETTINGS,
  STYLES,
  TRAVEL_POLICIES,
  VENUE_TYPES,
  categoriesIn,
  categoryKey,
  cityName,
  defaultUnit,
  extrasFor,
  extrasIn,
  featuresFor,
  groupOf,
  offerKey,
  packageOwnUnit,
  packageUnitOptions,
  servicesAmong,
  stylesFor,
} from './catalog';
import ka from '../i18n/ka.json';
import en from '../i18n/en.json';

/** Look a dotted key up in a translation file. */
const t = (dict: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], dict);

describe('catalog taxonomy (PROPOSALS.md P1–P5)', () => {
  it('puts every category in a known group, and every group has categories', () => {
    for (const c of CATEGORIES) expect(GROUPS).toContain(c.group);
    for (const g of GROUPS) expect(categoriesIn(g).length).toBeGreaterThan(0);
    expect(CATEGORIES.length).toBe(28);
    expect(GROUPS.length).toBe(10);
  });

  it('keeps the 14 live category URLs', () => {
    const live = ['fotografi', 'darbazi', 'dekori', 'floristi', 'makiaji', 'tmis-stili', 'manikiuri',
      'videografi', 'torti', 'musika', 'kaba', 'kostiumi', 'bechdebi', 'transporti'];
    for (const slug of live) expect(CATEGORIES.some((c) => c.slug === slug)).toBe(true);
  });

  it('has a Georgian and an English name for every label the catalog shows', () => {
    const keys = [
      ...CATEGORIES.map((c) => c.key),
      ...GROUPS.map((g) => `catalog.groups.${g}`),
      ...REGIONS.map((r) => `catalog.regions.${r}`),
      ...STYLES.map((s) => `catalog.styles.${s}`),
      ...Object.values(FEATURES).flat().map((f) => `catalog.features.${f}`),
      ...Object.values(CATEGORY_SERVICES).flat().map((f) => `catalog.features.${f}`),
      ...Object.values(CATEGORY_EXTRAS).flat().map((f) => `catalog.features.${f}`),
      ...PRICE_UNITS.map((u) => `catalog.units.${u}`),
      ...SETTINGS.map((s) => `catalog.settings.${s}`),
      ...VENUE_TYPES.map((v) => `catalog.venueTypes.${v}`),
      ...TRAVEL_POLICIES.map((p) => `catalog.travel.${p}`),
      // the header menu's dropdown and the home page's cards show every group too
      ...GROUPS.flatMap((g) => [`nav.g.vendors.i.${g}.t`, `nav.g.vendors.i.${g}.d`]),
      ...GROUPS.flatMap((g) => [`home.find.cat.${g}.name`, `home.find.cat.${g}.sub`]),
    ];
    for (const key of keys) {
      expect(typeof t(ka, key), `ka: ${key}`).toBe('string');
      expect(typeof t(en, key), `en: ${key}`).toBe('string');
    }
  });

  it('has a plural name for every category, in both languages (page titles, breadcrumbs)', () => {
    for (const c of CATEGORIES) {
      const key = c.key.replace('category.', 'categoryPlural.');
      expect(typeof t(ka, key), `ka: ${key}`).toBe('string');
      expect(typeof t(en, key), `en: ${key}`).toBe('string');
    }
  });

  it('prices venues per guest, cakes per kilo, everyone else per event', () => {
    expect(defaultUnit('venues')).toBe('guest');
    expect(defaultUnit('cake')).toBe('kg');
    expect(defaultUnit('photo')).toBe('event');
    expect(defaultUnit(undefined)).toBe('event');
  });

  it('offers styles to no group (taken off photo/video and decor on 2026-12-13)', () => {
    for (const g of GROUPS) expect(stylesFor(g)).toEqual([]);
  });
});

describe('civil ceremony venues („ხელის მოწერის სივრცე“, 2026-12-02)', () => {
  const slug = 'khelis-motseris-sivrtse';

  it('are the third category of venues and catering, after venue and catering', () => {
    expect(categoriesIn('venues').map((c) => c.slug)).toEqual(['darbazi', 'keiteringi', slug]);
    expect(groupOf(slug)).toBe('venues');
  });

  it('carry their own names in Georgian and English', () => {
    const key = categoryKey(slug);
    expect(key).toBe('category.civilVenue');
    expect(t(ka, key)).toBe('ხელის მოწერის სივრცე');
    expect(t(en, key)).toBe('Civil ceremony venue');
    expect(t(ka, 'categoryPlural.civilVenue')).toBe('ხელის მოწერის სივრცეები');
    expect(t(en, 'categoryPlural.civilVenue')).toBe('Civil ceremony venues');
  });

  it('price per guest unless the business picks a unit, like the rest of the group', () => {
    expect(defaultUnit(groupOf(slug))).toBe('guest');
  });
});

describe('wedding cars („საქორწილო მანქანები“, 2026-12-02)', () => {
  it('are a group of their own, just before other services', () => {
    expect(GROUPS.slice(-2)).toEqual(['cars', 'other']);
  });

  it('hold two tabs: the car (once transport) and car decoration', () => {
    expect(categoriesIn('cars').map((c) => c.slug)).toEqual(['transporti', 'manqanis-gaformeba']);
  });

  it('took transport out of other services', () => {
    expect(categoriesIn('other').map((c) => c.slug)).toEqual(['bechduri-mosatsvevebi', 'koordinatori']);
    expect(groupOf('transporti')).toBe('cars');
  });

  it('carry their names in Georgian and English', () => {
    expect(t(ka, 'catalog.groups.cars')).toBe('საქორწილო მანქანები');
    expect(t(en, 'catalog.groups.cars')).toBe('Wedding cars');
    expect(t(ka, categoryKey('transporti'))).toBe('მანქანა');
    expect(t(en, categoryKey('transporti'))).toBe('Car');
    expect(categoryKey('manqanis-gaformeba')).toBe('category.carDecor');
    expect(t(ka, 'category.carDecor')).toBe('მანქანის გაფორმება');
    expect(t(en, 'category.carDecor')).toBe('Car decoration');
  });

  it('give each tab a page title that differs from the group’s', () => {
    for (const dict of [ka, en]) {
      const group = t(dict, 'catalog.groups.cars');
      expect(t(dict, 'categoryPlural.transport')).not.toBe(group);
      expect(t(dict, 'categoryPlural.carDecor')).not.toBe(group);
    }
  });

  it('no longer list transport under other services, in the menu or on the home page', () => {
    for (const dict of [ka, en]) {
      expect(t(dict, 'nav.g.vendors.i.other.d')).not.toMatch(/ტრანსპორტ|transport/i);
      expect(t(dict, 'home.find.cat.other.sub')).not.toMatch(/ტრანსპორტ|transport/i);
    }
  });

  it('price per event unless the business picks a unit', () => {
    expect(defaultUnit('cars')).toBe('event');
  });
});

describe('venue types: villa („ვილა“, 2026-12-02)', () => {
  it('is offered after the five earlier types, which keep their order', () => {
    expect(VENUE_TYPES).toEqual(['restaurant', 'hall', 'openAir', 'winery', 'hotel', 'villa']);
  });

  it('is named in Georgian and English', () => {
    expect(t(ka, 'catalog.venueTypes.villa')).toBe('ვილა');
    expect(t(en, 'catalog.venueTypes.villa')).toBe('Villa');
  });
});

// „ასევე სთავაზობს" on a venue (Beka, 2026-12-11): catering reads „კვება და ქეითერინგი" there, and
// four services join it. They are kept with the venue's features and are not catalog filters.
describe('what a venue also offers (2026-12-11)', () => {
  it('adds four services to a venue’s features, after the two it had', () => {
    expect(FEATURES.venues).toEqual(['accommodation', 'parking', 'staff', 'lighting', 'sound', 'coordinator']);
    expect(servicesAmong(FEATURES.venues)).toEqual(['staff', 'lighting', 'sound', 'coordinator']);
  });

  it('names them in Georgian and English', () => {
    const names = (dict: unknown) => servicesAmong(FEATURES.venues).map((f) => t(dict, `catalog.features.${f}`));
    expect(names(ka)).toEqual(['მომსახურე პერსონალი', 'განათება', 'ხმა', 'ღონისძიების კოორდინატორი']);
    expect(names(en)).toEqual(['Service staff', 'Lighting', 'Sound', 'Event coordinator']);
  });

  it('lists a business’s services in the list’s order, whatever order they were ticked in', () => {
    expect(servicesAmong(['sound', 'parking', 'staff'])).toEqual(['staff', 'sound']);
    expect(servicesAmong(['parking'])).toEqual([]);
  });

  it('leaves parking and rooms as a venue’s extras and filters, and the other groups as they were', () => {
    expect(extrasIn('venues')).toEqual(['accommodation', 'parking']);
    for (const g of GROUPS.filter((x) => x !== 'venues')) expect(extrasIn(g), g).toEqual(FEATURES[g]);
  });

  it('calls catering food and catering as an offer, while the category keeps its name', () => {
    expect(offerKey('keiteringi')).toBe('catalog.offers.catering');
    expect(t(ka, offerKey('keiteringi'))).toBe('კვება და ქეითერინგი');
    expect(t(en, offerKey('keiteringi'))).toBe('Food & catering');
    expect(t(ka, categoryKey('keiteringi'))).toBe('ქეითერინგი');
    expect(t(en, categoryKey('keiteringi'))).toBe('Catering');
  });

  it('names every other category as an offer by its own name', () => {
    for (const c of CATEGORIES.filter((x) => x.slug !== 'keiteringi')) expect(offerKey(c.slug)).toBe(c.key);
  });
});

// Sound and lighting are not a category (Beka, 2026-12-11, after a look at The Knot, Zola and
// WeddingWire): a rental and a band / DJ tick them as services, the way a venue does. A band or DJ
// also ticks „აპარატურა" (his word, the same day).
describe('sound and lighting for a rental and a band (2026-12-11)', () => {
  it('lets those two categories tick lighting and sound, and no other category', () => {
    expect(CATEGORY_SERVICES).toEqual({ inventari: ['lighting', 'sound'], musika: ['lighting', 'sound', 'equipment'] });
    for (const slug of Object.keys(CATEGORY_SERVICES)) expect(groupOf(slug), slug).toBeDefined();
  });

  it('asks only a band or DJ for its equipment, named „აპარატურა"', () => {
    expect(t(ka, 'catalog.features.equipment')).toBe('აპარატურა');
    expect(t(en, 'catalog.features.equipment')).toBe('Equipment');
    for (const c of CATEGORIES) expect(featuresFor(c.slug).includes('equipment'), c.slug).toBe(c.slug === 'musika');
  });

  it('shows the services in one order everywhere: lighting, sound, then equipment', () => {
    expect(SERVICE_FEATURES).toEqual(['staff', 'lighting', 'sound', 'equipment', 'coordinator']);
    expect(servicesAmong(['equipment', 'jazz', 'sound', 'lighting'])).toEqual(['lighting', 'sound', 'equipment']);
  });

  it('offers only services there: nothing new under „დამატებით", no new catalog filter', () => {
    for (const list of Object.values(CATEGORY_SERVICES)) expect(servicesAmong(list)).toEqual(list);
    expect(extrasIn('decor')).toEqual([]);
    expect(extrasIn('music')).toEqual(['folk', 'pop', 'jazz', 'classical', 'electronic']);
  });

  it('adds them after the group’s own features', () => {
    expect(featuresFor('musika')).toEqual(['folk', 'pop', 'jazz', 'classical', 'electronic', 'lighting', 'sound', 'equipment']);
    expect(featuresFor('inventari')).toEqual(['lighting', 'sound']);
  });

  it('leaves every other category with its group’s features, a venue’s six included', () => {
    for (const c of CATEGORIES.filter((x) => !(x.slug in CATEGORY_SERVICES) && !(x.slug in CATEGORY_EXTRAS))) {
      expect(featuresFor(c.slug), c.slug).toEqual(FEATURES[c.group]);
    }
    expect(featuresFor('darbazi')).toEqual(['accommodation', 'parking', 'staff', 'lighting', 'sound', 'coordinator']);
    expect(featuresFor('no-such-category')).toEqual([]);
  });
});

// A car rental says whether its cars come with a driver, without one, or both (Beka, 2026-12-14):
// two boxes, since a box left empty must mean "not offered", never "the other one".
describe('a car’s driver (2026-12-14)', () => {
  it('asks the cars’ category alone, with two boxes', () => {
    expect(CATEGORY_EXTRAS).toEqual({ transporti: ['withDriver', 'selfDrive'] });
    expect(DRIVER_CATEGORY).toBe('transporti');
    expect(DRIVER_OPTIONS).toEqual(['withDriver', 'selfDrive']);
    for (const c of CATEGORIES) {
      expect(featuresFor(c.slug).includes('withDriver'), c.slug).toBe(c.slug === 'transporti');
    }
  });

  it('names them in Georgian and English', () => {
    expect(DRIVER_OPTIONS.map((f) => t(ka, `catalog.features.${f}`))).toEqual(['მძღოლით', 'მძღოლის გარეშე']);
    expect(DRIVER_OPTIONS.map((f) => t(en, `catalog.features.${f}`))).toEqual(['With a driver', 'Without a driver']);
    expect(t(ka, 'vendors.driver')).toBe('მძღოლი');
    expect(t(en, 'vendors.driver')).toBe('Driver');
  });

  it('keeps them among the extras, not the services', () => {
    expect(servicesAmong(DRIVER_OPTIONS)).toEqual([]);
    expect(extrasFor('transporti')).toEqual(['withDriver', 'selfDrive']);
  });

  it('asks car decoration only once it also offers cars', () => {
    expect(extrasFor('manqanis-gaformeba')).toEqual([]);
    expect(extrasFor('manqanis-gaformeba', ['transporti'])).toEqual(['withDriver', 'selfDrive']);
  });

  it('leaves every other category’s extras as its group’s', () => {
    for (const c of CATEGORIES.filter((x) => x.slug !== 'transporti')) expect(extrasFor(c.slug), c.slug).toEqual(extrasIn(c.group));
  });
});

describe('a package’s price unit (each one listed once, 2026-12-02)', () => {
  it('lists every unit exactly once, with the empty option standing for the inherited one', () => {
    for (const inherited of PRICE_UNITS) {
      const shown = [inherited, ...packageUnitOptions(inherited, '')];
      expect(shown.sort(), `inherited: ${inherited}`).toEqual([...PRICE_UNITS].sort());
    }
  });

  it('lists the other units in their usual order', () => {
    expect(packageUnitOptions('guest', '')).toEqual(['event', 'hour', 'kg', 'item']);
    expect(packageUnitOptions('event', 'hour')).toEqual(['guest', 'hour', 'kg', 'item']);
  });

  it('never drops the unit a package has selected', () => {
    expect(packageUnitOptions('guest', 'guest')).toContain('guest');
  });

  it('shows a package saved with the inherited unit as the empty option', () => {
    expect(packageOwnUnit('guest', 'guest')).toBe('');
    expect(packageOwnUnit('event', 'event')).toBe('');
  });

  it('keeps a package’s own different unit', () => {
    expect(packageOwnUnit('hour', 'guest')).toBe('hour');
    expect(packageOwnUnit('guest', 'event')).toBe('guest');
  });

  it('treats a package with no unit as following its profile', () => {
    expect(packageOwnUnit(null, 'guest')).toBe('');
    expect(packageOwnUnit(undefined, 'event')).toBe('');
    expect(packageOwnUnit('', 'kg')).toBe('');
  });
});

describe('catalog', () => {
  it('has unique category slugs', () => {
    const slugs = CATEGORIES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('has unique city slugs', () => {
    expect(new Set(CITIES.map((c) => c.slug)).size).toBe(CITIES.length);
  });

  it('maps a known category slug to its i18n key', () => {
    expect(categoryKey('fotografi')).toBe('category.photographer');
  });

  it('falls back to the slug for an unknown category', () => {
    expect(categoryKey('does-not-exist')).toBe('does-not-exist');
  });

  it('maps a known city slug to its Georgian name', () => {
    expect(cityName('tbilisi')).toBe('თბილისი');
  });

  it('falls back to the slug for an unknown city', () => {
    expect(cityName('atlantis')).toBe('atlantis');
  });
});
