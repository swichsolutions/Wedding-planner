import { NgTemplateOutlet } from '@angular/common';
import { Component, DOCUMENT, DestroyRef, ElementRef, RESPONSE_INIT, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, switchMap, tap } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { seoTitle } from '../../core/page-title';
import { ChipOption, FilterChip } from '../../components/filter-chip/filter-chip';
import { VendorCard } from '../../components/vendor-card/vendor-card';
import { CarouselArrow } from '../../components/carousel-arrow/carousel-arrow';
import { VendorService } from '../../core/vendor.service';
import { Vendor, VendorFilter } from '../../core/vendor.models';
import {
  DRIVER_CATEGORY,
  DRIVER_OPTIONS,
  GROUPS,
  GUEST_BUCKETS,
  GroupKey,
  REGIONS,
  SETTINGS,
  VENUE_TYPES,
  categoriesIn,
  categoryKey,
  categoryPath,
  defaultUnit,
  extrasIn,
  groupBySlug,
  groupOf,
  groupPath,
  isCategory,
  STYLE_GROUPS,
  stylesFor,
} from '../../core/catalog';
import { LanguageService } from '../../i18n/language.service';
import { formatGel } from '../../core/money';
import { VendorInvite } from '../../components/vendor-invite/vendor-invite';
import { ChosenInView } from '../../core/chosen-in-view.directive';
import { OpenCard } from '../../core/open-card.directive';
import { ContentCard } from '../../components/content-card/content-card';
import { CatalogTextService } from '../../core/catalog-text.service';
import { FaqItem } from '../../core/catalog-text.models';
import { ContentApiService } from '../../core/content-api.service';
import { ContentSummary } from '../../core/content.models';
import { renderMarkdown } from '../../core/markdown';
import { breadcrumbList, catalogTrail, faqPage, itemList, removeJsonLd, setJsonLd, webPage } from '../../core/structured-data';

/** Max-price options per price unit (a venue's 80 ₾ is per guest; a photographer's 1500 per event). */
const PRICE_BUCKETS: Record<string, number[]> = {
  guest: [50, 80, 120, 200],
  kg: [40, 60, 80, 120],
  event: [500, 1000, 2000, 3000, 5000, 10000],
};

/** Features shown as the group's first filter (the rest sit under „მეტი ფილტრი"). */
const PRIMARY_FEATURES: Partial<Record<GroupKey, string[]>> = {
  attire: ['sale', 'rental'],
  beauty: ['comesToYou'],
};

/**
 * Catalog pages with a title and description of their own, for the searches they answer (the
 * owner's approval of the SEO audit, 2026-11-13): address → i18n prefix (…Title, …Meta).
 */
const OWN_SEO: Record<string, string> = {
  'sivrtseebi-da-kveba': 'vendors.seoVenues',
  torti: 'vendors.seoCake',
};

/** Groups whose picture file has another name than the group (the files are older than the groups). */
const GROUP_PICS: Partial<Record<GroupKey, string>> = { accessories: 'rings', cars: 'transport' };

const JSON_LD_ID = 'catalog-jsonld';

const csv = (v: string | null): string[] | undefined => (v ? v.split(',').filter(Boolean) : undefined);

/** Where the „მძღოლი" chip stands: the cars' page and their group's, not car decoration's. */
const takesDriver = (group: string | undefined, category: string | undefined): boolean =>
  category ? category === DRIVER_CATEGORY : !!group && group === groupOf(DRIVER_CATEGORY);

/**
 * /vendors — „სივრცეები და მომსახურებები" (guide §4): every category on one page. Picking a
 * group or category changes the results and filters in place; every filter lives in the URL,
 * so any view is shareable and server-rendered. A group and a category have addresses of their
 * own (/foto-da-video, /fotografi: the route's `slug`, since 2026-11-13); the filters are
 * parameters on whichever address is open.
 */
@Component({
  selector: 'app-vendor-browse',
  imports: [NgTemplateOutlet, TranslatePipe, VendorCard, RouterLink, VendorInvite, ContentCard, ChosenInView, FilterChip, OpenCard, CarouselArrow],
  host: { class: 'theme-brand' },
  templateUrl: './vendor-browse.html',
  styleUrl: './vendor-browse.scss',
})
export class VendorBrowse {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly vendorService = inject(VendorService);
  private readonly textApi = inject(CatalogTextService);
  private readonly contentApi = inject(ContentApiService);
  private readonly lang = inject(LanguageService);
  private readonly t = inject(TranslateService);
  private readonly titleService = inject(Title);
  private readonly meta = inject(Meta);
  /** SSR only (null in the browser): a failed load answers 503. */
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  protected readonly groups = GROUPS;
  /** A group's tile picture: the home carousel's render at 300px (public/media/cat). */
  protected readonly groupPic = (g: GroupKey): string => `/media/cat/${GROUP_PICS[g] ?? g}-300.webp`;
  /** The four pictures in the „ყველა კატეგორია" tile. */
  protected readonly allPics: GroupKey[] = ['venues', 'decor', 'cake', 'accessories'];

  /**
   * The row of tiles is wider than the window (under about 1350px) and scrolls sideways: a mouse
   * then gets the "next" ring. Measured in the browser only; the server draws no ring.
   */
  private readonly groupsRow = viewChild<ElementRef<HTMLElement>>('groupsRow');
  protected readonly groupsScroll = signal(false);

  /** One step along the row of tiles; from its end, back to the start (there is no "previous"). */
  protected groupsNext(): void {
    const row = this.groupsRow()?.nativeElement;
    if (!row) return;
    const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: atEnd ? 0 : row.scrollLeft + row.clientWidth * 0.6, behavior: calm ? 'instant' : 'smooth' });
  }

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  /** The address's own segment: a group's or a category's. None on /vendors. */
  private readonly slug = toSignal(this.route.paramMap.pipe(map((p) => p.get('slug'))), { requireSync: true });

  /** Active filter, derived from the URL so every view is shareable/deep-linkable. */
  protected readonly filter = computed<VendorFilter>(() => {
    const p = this.params();
    const slug = this.slug();
    // Ignore non-numeric ?maxPrice (e.g. "abc" → NaN) instead of sending it to the API.
    const maxPrice = Number(p.get('maxPrice'));
    // The address names the group or the category. ?group= and ?category= are the old form:
    // known values are redirected to their address, so only unknown ones are still read here.
    const group = (isCategory(slug) ? undefined : groupBySlug(slug)) ?? p.get('group') ?? undefined;
    const category = (isCategory(slug) ? slug : null) ?? p.get('category') ?? undefined;
    // The driver is kept in the address on the way to car decoration (the category links keep the
    // filters), but narrows only where its chip is there to show it and take it off.
    const features = csv(p.get('features'))?.filter((f) => !DRIVER_OPTIONS.includes(f) || takesDriver(group, category));
    return {
      group,
      category,
      city: p.get('city') ?? undefined,
      region: p.get('region') ?? undefined,
      maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : undefined,
      // no group offers styles now (catalog.ts): an old link's ?styles= must not narrow the list
      // with no chip on the page to show for it
      styles: STYLE_GROUPS.length ? csv(p.get('styles')) : undefined,
      guests: p.get('guests') ?? undefined,
      setting: p.get('setting') ?? undefined,
      venueType: p.get('venueType') ?? undefined,
      features: features?.length ? features : undefined,
      q: p.get('q') ?? undefined,
      sort: p.get('sort') ?? undefined,
      vip: p.get('vip') === '1' || undefined,
    };
  });

  /** The group in view: the address names it, or names one of its categories (/darbazi). */
  protected readonly group = computed<GroupKey | null>(() => {
    const f = this.filter();
    const g = (f.group as GroupKey | undefined) ?? (f.category ? groupOf(f.category) : undefined);
    return g && GROUPS.includes(g) ? g : null;
  });
  protected readonly subtypes = computed(() => {
    const g = this.group();
    return g ? categoriesIn(g) : [];
  });
  protected readonly styles = computed(() => {
    const g = this.group();
    return g ? stylesFor(g) : [];
  });
  protected readonly primaryFeatures = computed(() => PRIMARY_FEATURES[this.group() ?? 'other'] ?? []);
  protected readonly moreFeatures = computed(() => {
    const g = this.group();
    if (!g) return [];
    const primary = this.primaryFeatures();
    // a venue's services (staff, lighting, sound, a coordinator) are on its profile, not in the filters
    return extrasIn(g).filter((f) => !primary.includes(f));
  });
  /**
   * A car rental's driver (2026-12-14): one chip with two choices, not two toggles. A rental ticks
   * one box or both; the couple picks one answer, and a rental with both is found under either.
   */
  protected readonly showDriver = computed(() => takesDriver(this.group() ?? undefined, this.filter().category));
  protected readonly driverOptions = computed(() => this.named(DRIVER_OPTIONS, 'catalog.features.'));
  protected readonly driver = computed(() => this.filter().features?.find((f) => DRIVER_OPTIONS.includes(f)));
  /** „მეტი ფილტრი" holds the venue type and the remaining features. */
  protected readonly hasMore = computed(() => this.group() === 'venues' || this.moreFeatures().length > 0);
  protected readonly moreOpen = signal(false);

  /** Phones: the filter chips are out (they wait behind one button there; always out from tablets up). */
  protected readonly filtersOpen = signal(false);
  /** How many of the box's filters are in use: the number on that button. */
  protected readonly filterCount = computed(() => {
    const f = this.filter();
    const single = [f.city, f.region, f.maxPrice, f.guests, f.setting, f.venueType].filter(Boolean).length;
    return single + (f.styles?.length ?? 0) + (f.features?.length ?? 0);
  });

  protected readonly priceUnit = computed(() => defaultUnit(this.group() ?? undefined));
  protected readonly priceBuckets = computed(() => PRICE_BUCKETS[this.priceUnit()] ?? PRICE_BUCKETS['event']);

  // The lists the filter chips open, in the page's language.
  protected readonly regionOptions = computed(() => this.named(REGIONS, 'catalog.regions.'));
  protected readonly guestOptions = computed(() => this.named(GUEST_BUCKETS, 'catalog.guests.'));
  /** "Both" is no choice of its own: a venue with both answers either. */
  protected readonly settingOptions = computed(() => this.named(SETTINGS.filter((s) => s !== 'both'), 'catalog.settings.'));
  protected readonly venueTypeOptions = computed(() => this.named(VENUE_TYPES, 'catalog.venueTypes.'));
  protected readonly styleOptions = computed(() => this.named(this.styles(), 'catalog.styles.'));
  protected readonly priceOptions = computed<ChipOption[]>(() => {
    const lang = this.lang.current();
    const per = this.t.instant('catalog.per.' + this.priceUnit());
    return this.priceBuckets().map((p) => ({ value: String(p), label: `≤ ${formatGel(p, lang)} ${per}`.trim() }));
  });
  /** An order's short name is what its chip says: the row's own text is too long for a phone. */
  protected readonly sortOptions = computed<ChipOption[]>(() => {
    void this.lang.current();
    return ['price_asc', 'price_desc'].map((sort) => ({
      value: sort,
      label: this.t.instant('catalog.sort.' + sort),
      short: this.t.instant('vendors.sortShort.' + sort),
    }));
  });

  protected readonly hasFilters = computed(() => {
    const f = this.filter();
    return !!(f.category || f.city || f.region || f.maxPrice || f.styles || f.guests || f.setting ||
      f.venueType || f.features || f.q || f.vip);
  });

  /** The visitor narrowed the list themselves (a city, a price, a search…), beyond the page's own
   * category or group. An empty list then means "change the filters"; without it, the category
   * simply has no vendors yet, and the empty state says that instead (2026-11-28). */
  protected readonly hasNarrowing = computed(() => {
    const f = this.filter();
    return !!(f.city || f.region || f.maxPrice || f.styles || f.guests || f.setting || f.venueType || f.features || f.q || f.vip);
  });

  protected readonly loadError = signal(false);
  /** True until each request answers — the grid shows skeletons, not a false "0 vendors". */
  protected readonly loading = signal(true);
  protected readonly skeletons = [0, 1, 2, 3, 4, 5, 6, 7];
  private readonly reload = signal(0);

  // Errors are caught per-request so a failed load can't kill the filter stream.
  protected readonly results = toSignal(
    combineLatest([toObservable(this.filter), toObservable(this.reload)]).pipe(
      switchMap(([f]) => {
        this.loading.set(true);
        this.loadError.set(false);
        return this.vendorService.list(f).pipe(
          tap(() => this.loading.set(false)),
          catchError(() => {
            this.loading.set(false);
            this.loadError.set(true);
            // 503, not a 200 with an error message in it: a crawler comes back later instead of
            // taking the empty catalog for the page (the landing and profile pages do the same).
            if (this.responseInit) this.responseInit.status = 503;
            return of([] as Vendor[]);
          }),
        );
      }),
    ),
    { initialValue: [] as Vendor[] },
  );

  /**
   * The page's main heading: the category's own (plural) name on a category page, the group's on a
   * group page, „სივრცეები და მომსახურებები" on /vendors. (Until 2026-11-16 a category page showed
   * its group's name, so /fotografi was headed „ფოტო და ვიდეო".)
   */
  protected readonly headingKey = computed(() => {
    const g = this.group();
    const c = this.filter().category;
    if (!g) return 'vendors.title';
    return c && isCategory(c) ? categoryKey(c).replace('category.', 'categoryPlural.') : `catalog.groupHeadings.${g}`;
  });

  /**
   * The page's own text (the admin's catalog texts): asked for beside the list, so the server
   * waits for the slower of the two, not for both; null when none is written or the API is slow.
   */
  protected readonly text = toSignal(
    toObservable(this.slug).pipe(
      switchMap((slug) => (slug ? this.textApi.get(isCategory(slug) ? 'category' : 'group', slug) : of(null))),
    ),
    { initialValue: null },
  );

  /** The articles about this category (content pages that name it), for the row under the list. */
  protected readonly articles = toSignal(
    toObservable(this.slug).pipe(
      switchMap((slug) => (slug && isCategory(slug) ? this.contentApi.forCategory(slug) : of([] as ContentSummary[]))),
    ),
    { initialValue: [] as ContentSummary[] },
  );

  /** The intro as HTML, in the page's language, or null: then the built-in lead shows. */
  protected readonly intro = computed(() => {
    void this.lang.current();
    const t = this.text();
    const md = t ? this.pick(t.introKa, t.introEn) : null;
    return md ? renderMarkdown(md) : null;
  });

  protected readonly faqs = computed<FaqItem[]>(() => {
    void this.lang.current();
    return (this.text()?.faqs ?? [])
      .map((f) => ({ q: this.pick(f.questionKa, f.questionEn) ?? '', a: this.pick(f.answerKa, f.answerEn) ?? '' }))
      .filter((f) => f.q && f.a);
  });

  /** The English text where the page is in English and one is written; else the Georgian. */
  private pick(ka: string | null, en: string | null): string | null {
    return (this.lang.current() === 'en' && en) || ka || null;
  }

  /**
   * The line under the heading: the category's own where one is written (categoryTag), else its
   * group's. One per group at least, not one sentence on all 39 catalog pages (the checker counted
   * it as duplicate text, SEO round of 2026-12-08); the admin's catalog texts replace it where set.
   */
  protected readonly leadKey = computed(() => {
    void this.lang.current();
    const g = this.group();
    const c = this.filter().category;
    if (!g) return 'vendors.subtitle';
    if (c && isCategory(c)) {
      const own = `categoryTag.${c}`;
      if (this.t.instant(own) !== own) return own;
    }
    return `catalog.groupLeads.${g}`;
  });

  constructor() {
    // Title + description follow the category or group in view: each is its own search entry at
    // its own address, so a category must not repeat its group's title. The structured data
    // (what the page is, where it sits in the catalog) follows with them.
    const doc = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => removeJsonLd(doc, JSON_LD_ID));
    afterNextRender(() => {
      const row = this.groupsRow()?.nativeElement;
      if (!row || typeof ResizeObserver === 'undefined') return;
      const watch = new ResizeObserver(() => this.groupsScroll.set(row.scrollWidth > row.clientWidth + 1));
      watch.observe(row);
      destroyRef.onDestroy(() => watch.disconnect());
    });
    effect(() => {
      const lang = this.lang.current();
      const g = this.group();
      const c = this.filter().category;
      const slug = this.slug();
      const own = slug ? OWN_SEO[slug] : undefined;
      const text = this.text();
      const faqs = this.faqs();
      const tr = (key: string, params?: Record<string, unknown>): string => this.t.instant(key, params);
      let name: string;
      let title: string;
      let description: string;
      if (g) {
        name = tr(this.headingKey());
        // a title in the words people search, where one is set (vendors.pageTitles, 2026-11-16);
        // instant() answers with the key itself when there is none
        const pageTitleKey = `vendors.pageTitles.${slug}`;
        const pageTitle = slug ? tr(pageTitleKey) : pageTitleKey;
        title = own ? tr(`${own}Title`) : pageTitle !== pageTitleKey ? pageTitle : name;
        // a group page describes itself with its own lead; a category with the shared pattern
        description = own ? tr(`${own}Meta`) : c ? tr('vendors.metaGroup', { group: name }) : tr(`catalog.groupLeads.${g}`);
      } else {
        name = tr('vendors.title');
        title = tr('vendors.seoTitle');
        description = tr('vendors.metaAll');
      }
      // the admin's own title and description for the page win over the built-in ones
      title = this.pick(text?.seoTitleKa ?? null, text?.seoTitleEn ?? null) ?? title;
      description = this.pick(text?.metaDescriptionKa ?? null, text?.metaDescriptionEn ?? null) ?? description;
      this.titleService.setTitle(seoTitle(title, tr('brand.name')));
      this.meta.updateTag({ name: 'description', content: description });
      // the businesses listed, in their order (the city pages had this; the catalog's did not)
      const listed = this.results().map((v) => ({ name: v.name, path: `/${v.categorySlug}/${v.citySlug}/${v.slug}` }));
      setJsonLd(doc, JSON_LD_ID, [
        webPage('CollectionPage', { name, description, path: slug ? `/${slug}` : '/vendors', lang }),
        breadcrumbList(catalogTrail(tr, g, c)),
        ...(listed.length ? [itemList(name, listed)] : []),
        ...(faqs.length ? [faqPage(faqs.map((f) => ({ question: f.q, answer: f.a })))] : []),
      ]);
    });
    // A group, a category or a filtered view with no vendors in it is a thin page: out of the
    // index until it has some. So is a page whose list failed to load. (App clears the tag on
    // every navigation; the list loads again after each one, so this runs again too.)
    effect(() => {
      const empty = !this.loading() && !this.loadError() && this.results().length === 0;
      if (this.loadError() || (empty && (this.group() || this.hasFilters()))) this.meta.updateTag({ name: 'robots', content: 'noindex' });
      else this.meta.removeTag("name='robots'");
    });
    // Open „მეტი ფილტრი" when the URL already uses one of its filters.
    effect(() => {
      const f = this.filter();
      if (f.venueType || f.features?.some((x) => this.moreFeatures().includes(x))) this.moreOpen.set(true);
    });
  }

  /** A group's address (/vendors for all of them). A new group starts clean: its link keeps
   * only the search (searchParams). */
  protected readonly groupPath = groupPath;
  protected readonly searchParams = computed<Params>(() => ({ q: this.filter().q ?? null }));

  /** A category chip's address; the first chip is the group's own. The chips keep the filters
   * that are on (filterParams), so with none of them the links carry no parameters. */
  protected readonly categoryPath = categoryPath;
  protected readonly filterParams = computed<Params>(() => ({ ...this.currentParams(), group: null, category: null }));

  /** A filter chip's choice; '' takes the filter off. */
  protected setFilter(key: string, value: string): void {
    this.navigate({ [key]: value || null });
  }

  protected toggleFeature(feature: string): void {
    const current = this.filter().features ?? [];
    const next = current.includes(feature) ? current.filter((f) => f !== feature) : [...current, feature];
    this.navigate({ features: next.length ? next.join(',') : null });
  }

  /** The driver chip's choice replaces the other one; '' takes it off. */
  protected setDriver(value: string): void {
    const next = [...(this.filter().features ?? []).filter((f) => !DRIVER_OPTIONS.includes(f)), ...(value ? [value] : [])];
    this.navigate({ features: next.length ? next.join(',') : null });
  }

  protected isFeatureOn(feature: string): boolean {
    return this.filter().features?.includes(feature) ?? false;
  }

  protected search(event: Event, value: string): void {
    event.preventDefault();
    this.navigate({ q: value.trim() || null });
  }

  /**
   * An emptied search box drops the search at once (deleting the words, or the box's own ×):
   * the results kept the old search until "Search" was pressed again (2026-12-02). New words
   * still wait for the button or Enter, so the list doesn't reload at every letter.
   */
  protected clearSearchIfEmpty(value: string): void {
    if (!value.trim() && this.filter().q) this.navigate({ q: null });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  /** Clears the filters but stays in the current group. */
  protected clearFilters(): void {
    this.router.navigate([groupPath(this.group())]);
  }

  /** A chip's rows from a list of keys: each row's text is its translation. */
  private named(keys: readonly string[], prefix: string): ChipOption[] {
    void this.lang.current();
    return keys.map((key) => ({ value: key, label: this.t.instant(prefix + key) }));
  }

  private currentParams(): Params {
    const p = this.params();
    return Object.fromEntries(p.keys.map((k) => [k, p.get(k)]));
  }

  private navigate(changes: Params): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: changes, queryParamsHandling: 'merge' });
  }
}
