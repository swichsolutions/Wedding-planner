import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Observable, catchError, map, of, throwError, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import { categoryKey } from './catalog';
import { cityKa } from './city-name';
import { Vendor, VendorFilter } from './vendor.models';

/** API payload — same shape as Vendor, minus the derived category i18n key. */
type VendorDto = Omit<Vendor, 'categoryKey'>;

/** One approved category×city combination (count > 0) — the landing-page inventory. */
export interface Pairing {
  categorySlug: string;
  citySlug: string;
  /** Georgian display name (e.g. "თბილისი"): the vendors' own, see cityKa for one typed in Latin. */
  city: string;
  count: number;
}

/** Per-category inventory (approved vendors only) — the home-page category index. */
export interface CategoryStat {
  categorySlug: string;
  count: number;
  /** Lowest listed starting price in GEL; null when no vendor in the category lists one. */
  priceMin: number | null;
  /** Cities served, busiest first. */
  cities: { citySlug: string; city: string; count: number }[];
}

/**
 * Vendor data access. The API is the single source of truth: list/getBySlug errors
 * propagate so pages can show a real error state. (The old bundled-mock fallback is
 * gone — it silently rendered fake vendors whose ids collided with real ones, so a
 * mock profile's contact form delivered messages to an unrelated real vendor.)
 */
@Injectable({ providedIn: 'root' })
export class VendorService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  /**
   * How long a request may take. On the server a slow API would hold the whole page up (the
   * reader, the crawler and the Worker's CPU time); the page answers 503 instead and is rendered
   * again on the next visit. In the browser the usual patience.
   */
  private readonly limitMs = isPlatformServer(inject(PLATFORM_ID)) ? 4000 : 20000;

  list(filter: VendorFilter = {}): Observable<Vendor[]> {
    let params = new HttpParams();
    if (filter.group) params = params.set('group', filter.group);
    if (filter.category) params = params.set('category', filter.category);
    if (filter.city) params = params.set('city', filter.city);
    if (filter.region) params = params.set('region', filter.region);
    if (filter.maxPrice != null) params = params.set('maxPrice', String(filter.maxPrice));
    if (filter.styles?.length) params = params.set('styles', filter.styles.join(','));
    if (filter.guests) params = params.set('guests', filter.guests);
    if (filter.setting) params = params.set('setting', filter.setting);
    if (filter.venueType) params = params.set('venueType', filter.venueType);
    if (filter.features?.length) params = params.set('features', filter.features.join(','));
    if (filter.q) params = params.set('q', filter.q);
    if (filter.sort) params = params.set('sort', filter.sort);
    if (filter.vip) params = params.set('featured', 'true');

    return this.http
      .get<VendorDto[]>(`${this.base}/api/vendors`, { params })
      .pipe(timeout(this.limitMs), map((dtos) => dtos.map(toVendor)));
  }

  /** Home-page row — decorative, so it degrades to empty (row hides) on error. */
  featured(limit = 4): Observable<Vendor[]> {
    const params = new HttpParams().set('featured', 'true');
    return this.http.get<VendorDto[]>(`${this.base}/api/vendors`, { params }).pipe(
      map((dtos) => dtos.slice(0, limit).map(toVendor)),
      catchError(() => of([] as Vendor[])),
    );
  }

  /** Most-viewed vendors (lifetime profile views) — the home page "Popular" row. */
  popular(limit = 8): Observable<Vendor[]> {
    const params = new HttpParams().set('sort', 'popular');
    return this.http.get<VendorDto[]>(`${this.base}/api/vendors`, { params }).pipe(
      map((dtos) => dtos.slice(0, limit).map(toVendor)),
      catchError(() => of([] as Vendor[])),
    );
  }

  /**
   * Fire-and-forget engagement pings (VendorStat — the future featured-placement
   * sales tool). Failures are swallowed: telemetry must never break the UX.
   */
  trackView(vendorId: number): void {
    this.http
      .post(`${this.base}/api/vendors/${vendorId}/track-view`, null)
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  trackContact(vendorId: number): void {
    this.http
      .post(`${this.base}/api/vendors/${vendorId}/track-contact`, null)
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  /**
   * Existing category×city combinations (approved vendors only), most-stocked first.
   * Feeds the landing pages' cross-links; errors propagate — callers decide whether
   * the links are essential (they usually degrade to hidden rows).
   */
  pairings(): Observable<Pairing[]> {
    return this.http.get<Pairing[]>(`${this.base}/api/vendors/pairings`).pipe(
      timeout(this.limitMs),
      map((pairings) => pairings.map((p) => ({ ...p, city: cityKa(p.city, p.citySlug) }))),
    );
  }

  /**
   * Per-category counts, starting prices and cities for the home-page index.
   * Decorative: degrades to an empty list (rows fall back to their static blurbs) on
   * error or when the API is slow, so a cold API never holds up the SSR home page.
   */
  categoryStats(): Observable<CategoryStat[]> {
    return this.http.get<CategoryStat[]>(`${this.base}/api/vendors/categories`).pipe(
      timeout(4000),
      map((stats) =>
        stats.map((s) => ({ ...s, cities: s.cities.map((c) => ({ ...c, city: cityKa(c.city, c.citySlug) })) })),
      ),
      catchError(() => of([] as CategoryStat[])),
    );
  }

  /** Emits undefined when the vendor doesn't exist (404); other errors propagate. */
  getBySlug(categorySlug: string, citySlug: string, slug: string): Observable<Vendor | undefined> {
    return this.http
      .get<VendorDto>(`${this.base}/api/vendors/${categorySlug}/${citySlug}/${slug}`)
      .pipe(
        timeout(this.limitMs),
        map((dto): Vendor | undefined => toVendor(dto)),
        catchError((err: HttpErrorResponse) =>
          err.status === 404 ? of(undefined) : throwError(() => err),
        ),
      );
  }
}

/**
 * API DTO → frontend model: derive the category i18n key from its slug, and write the city in
 * Georgian letters where the business typed a town we know in Latin (cityKa), so no page has to
 * think about it.
 */
function toVendor(dto: VendorDto): Vendor {
  const city = cityKa(dto.city, dto.citySlug);
  return {
    ...dto,
    city,
    categoryKey: categoryKey(dto.categorySlug),
    // The API sends alt: null when the vendor never wrote one, and a null
    // property binding renders the literal string "null" — fall back to
    // descriptive text (real alt/SEO value, and a name for the thumb buttons).
    photos: dto.photos.map((p) => ({ ...p, alt: p.alt || `${dto.name} – ${city}` })),
  };
}
