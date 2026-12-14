/// <reference types="node" />
// Node's file reading is for this test alone: tests run in Node, but tsconfig.spec.json leaves its types out.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { CATEGORIES, CATEGORY_EXTRAS, CATEGORY_SERVICES, FEATURES, GROUPS, GROUP_SLUGS, VENUE_TYPES, categoryKey, offerKey } from './catalog';

/**
 * The API keeps its own copy of the category list (CategoryCatalog.cs, synced into the database
 * on every start). The two must agree: a category only one side knows has a page with no vendors,
 * or vendors with no page. Read from the backend's source, from the frontend folder the tests run in.
 */
const backend = (path: string): string => {
  const file = resolve(process.cwd(), '../backend/src', path);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};
const file = 'WeddingPlanner.Infrastructure/Data/CategoryCatalog.cs';
const source = backend(file);
/** `["key"] = …` entries of a C# dictionary, in order: key → the rest of its line. */
const dictionary = (code: string, name: string): Record<string, string> => {
  const body = code.match(new RegExp(`${name}[^{]*\\{([\\s\\S]*?)\\n\\s*\\};`))?.[1] ?? '';
  return Object.fromEntries([...body.matchAll(/\["([a-z]+)"\] = ([^\n]*?),?$/gm)].map(([, k, v]) => [k, v]));
};

/** ("slug", "group", "Georgian name", "English name") rows of CategoryCatalog.Categories, in order. */
const apiCategories = [...source.matchAll(/^\s*\("([a-z0-9-]+)", "([a-z]+)", "([^"]+)", "([^"]+)"\),/gm)].map(
  ([, slug, group, ka, en]) => ({ slug, group, ka, en }),
);

describe('the API’s category list (CategoryCatalog.cs)', () => {
  it('is found', () => {
    expect(source, file).not.toBe('');
    expect(apiCategories.length).toBeGreaterThan(0);
  });

  it('has the same categories as the site, in the same order and groups', () => {
    expect(apiCategories.map((c) => `${c.group}/${c.slug}`)).toEqual(CATEGORIES.map((c) => `${c.group}/${c.slug}`));
  });

  it('has the same groups as the site, in the same order', () => {
    const groups = source.match(/Groups = \{([^}]*)\}/)?.[1].match(/"([a-z]+)"/g)?.map((g) => g.slice(1, -1));
    expect(groups).toEqual(GROUPS);
  });

  it('names civil ceremony venues as the site does', () => {
    expect(apiCategories.find((c) => c.slug === 'khelis-motseris-sivrtse')).toEqual({
      slug: 'khelis-motseris-sivrtse',
      group: 'venues',
      ka: 'ხელის მოწერის სივრცე',
      en: 'Civil ceremony venue',
    });
  });

  it('names the wedding cars group’s two tabs as the site does', () => {
    expect(apiCategories.filter((c) => c.group === 'cars')).toEqual([
      { slug: 'transporti', group: 'cars', ka: 'მანქანა', en: 'Car' },
      { slug: 'manqanis-gaformeba', group: 'cars', ka: 'მანქანის გაფორმება', en: 'Car decoration' },
    ]);
  });
});

describe('the API’s other per-group lists', () => {
  it('give every group the same page address as the site (SiteAddresses.cs: sitemap, IndexNow)', () => {
    const code = backend('WeddingPlanner.Api/SiteAddresses.cs');
    expect(code).not.toBe('');
    const slugs = Object.fromEntries(Object.entries(dictionary(code, 'GroupSlugs')).map(([k, v]) => [k, v.replace(/"/g, '')]));
    expect(slugs).toEqual(GROUP_SLUGS);
    expect(Object.keys(slugs)).toEqual(GROUPS);
  });

  it('accept the same venue types as the site offers (CatalogRules.cs drops any other on save)', () => {
    const code = backend('WeddingPlanner.Api/CatalogRules.cs');
    const types = code.match(/VenueTypes = \{([^}]*)\}/)?.[1].match(/"[A-Za-z]+"/g)?.map((v: string) => v.slice(1, -1));
    expect(types).toEqual(VENUE_TYPES);
  });

  // A venue's „კვება და ქეითერინგი" is a line on its profile (Beka, 2026-12-11): the catering page
  // lists caterers alone, while any other offer still lists the business under that category.
  it('keep a venue that offers catering off the catering page, and no other offer', () => {
    const rules = backend('WeddingPlanner.Api/CatalogRules.cs');
    const profileOnly = rules.match(/ProfileOnlyOffers = \{([^}]*)\}/)?.[1].match(/"[a-z-]+"/g)?.map((v: string) => v.slice(1, -1));
    expect(profileOnly).toEqual(['keiteringi']);
    expect(offerKey('keiteringi')).not.toBe(categoryKey('keiteringi')); // the one offer with a name of its own

    const list = backend('WeddingPlanner.Api/Controllers/VendorsController.cs').replace(/\s+/g, ' ');
    expect(list).toContain(
      'query = CatalogRules.ProfileOnlyOffers.Contains(category) ' +
        '? query.Where(v => v.Category.Slug == category) ' +
        ': query.Where(v => v.Category.Slug == category || v.AlsoOffers.Contains(category));',
    );
  });

  it('give every group the same filter features as the site (CatalogRules.cs)', () => {
    const code = backend('WeddingPlanner.Api/CatalogRules.cs');
    expect(code).not.toBe('');
    const features = Object.fromEntries(
      Object.entries(dictionary(code, 'Features')).map(([k, v]) => [k, [...v.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1])]),
    );
    expect(features).toEqual(FEATURES);
    expect(Object.keys(features)).toEqual(GROUPS);
  });

  // Sound and lighting for a rental and a band / DJ (2026-12-11): the API drops a tick it does not
  // allow, so its list and the dashboard's must be one.
  it('let the same categories tick the same services as the site (CatalogRules.CategoryServices)', () => {
    const code = backend('WeddingPlanner.Api/CatalogRules.cs');
    const services = Object.fromEntries(
      Object.entries(dictionary(code, 'CategoryServices')).map(([k, v]) => [k, [...v.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1])]),
    );
    expect(services).toEqual(CATEGORY_SERVICES);
    // and the save goes through that list, not the group's alone
    const save = backend('WeddingPlanner.Api/Controllers/VendorDashboardController.cs');
    expect(save).toContain('CatalogRules.Clean(dto.Features, CatalogRules.AllowedFor(group, v.Category.Slug, v.AlsoOffers))');
  });

  // A car rental's driver (2026-12-14): allowed for the same category, and a filter of the list.
  it('let the same categories tick the same extras as the site, and filter by them (CatalogRules.CategoryExtras)', () => {
    const code = backend('WeddingPlanner.Api/CatalogRules.cs');
    const extras = Object.fromEntries(
      Object.entries(dictionary(code, 'CategoryExtras')).map(([k, v]) => [k, [...v.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1])]),
    );
    expect(extras).toEqual(CATEGORY_EXTRAS);
    expect(code).toContain('Concat(CategoryExtras.Values.SelectMany(f => f))');
    const list = backend('WeddingPlanner.Api/Controllers/VendorsController.cs');
    expect(list).toContain('CatalogRules.Clean(features?.Split(\',\'), CatalogRules.FilterFeatures)');
  });
});
