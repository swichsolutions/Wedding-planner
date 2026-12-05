import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { VendorDashboard, VendorPackageEdit } from '../../core/dashboard.service';
import { Dashboard } from './dashboard';

/** A venue (its group prices per guest) as the admin editor at /admin/vendors/2 loads it. */
const venue = (packages: VendorPackageEdit[], priceUnit: string | null = null): VendorDashboard => ({
  id: 2, name: 'Test hall', slug: 'test-hall-2', categorySlug: 'darbazi', city: 'თბილისი', citySlug: 'tbilisi',
  isApproved: true, isFeatured: false, bio: null, priceMin: null, priceRange: null, instagram: null, facebook: null,
  website: null, phone: null, whatsapp: null, mapUrl: null, areasServed: null, photos: [], group: 'venues', priceUnit, region: null,
  servedRegions: [], alsoOffers: [], styles: [], features: [], capacityMin: null, capacityMax: null, setting: null,
  venueType: null, depositTerms: null, cancellationTerms: null, travelPolicy: null, bookingLeadTime: null, packages,
  floorPlanUrl: null, videoLinks: [],
});

const pkg = (name: string, priceUnit: string | null): VendorPackageEdit =>
  ({ name, price: 100, priceUnit, included: null, duration: null });

// The package unit dropdown listed "per guest" twice: once as its first, empty option (the
// profile's unit) and again among the units (2026-12-02).
describe('Dashboard: a package’s price unit, in the admin editor', () => {
  let fixture: ComponentFixture<Dashboard>;
  let httpMock: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const select = (id: string) => el().querySelector<HTMLSelectElement>(`#${id}`)!;
  /** What a dropdown offers, the first (empty) option named by the unit it stands for. */
  const offered = (id: string, inherited: string) =>
    [...select(id).options].map((o) => o.value || inherited);

  async function open(v: VendorDashboard): Promise<void> {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '2' }) }, queryParamMap: of(convertToParamMap({})) },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/admin/vendors/2')).flush(v);
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/admin/vendors/2/photos')).flush([]);
    await fixture.whenStable();
  }

  async function changeProfileUnit(unit: string): Promise<void> {
    select('d-punit').value = unit;
    select('d-punit').dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    httpMock.match(() => true); // anything else the editor asks for on the side
    localStorage.clear();
  });

  it('lists every unit once in each package’s dropdown', async () => {
    await open(venue([pkg('A', null), pkg('B', 'guest'), pkg('C', 'hour')]));
    for (const i of [0, 1, 2]) {
      const units = offered(`d-pk-unit-${i}`, 'guest');
      expect(new Set(units).size, `package ${i}: ${units.join(', ')}`).toBe(units.length);
      expect([...units].sort()).toEqual(['event', 'guest', 'hour', 'item', 'kg']);
    }
  });

  it('shows a package saved with the profile’s unit as the first option, and keeps another unit', async () => {
    await open(venue([pkg('A', null), pkg('B', 'guest'), pkg('C', 'hour')]));
    expect(select('d-pk-unit-0').value).toBe('');
    expect(select('d-pk-unit-1').value).toBe('');
    expect(select('d-pk-unit-2').value).toBe('hour');
  });

  it('still lists every unit once after the profile takes a package’s own unit', async () => {
    await open(venue([pkg('A', null), pkg('C', 'hour')]));
    await changeProfileUnit('hour');
    for (const i of [0, 1]) {
      const units = offered(`d-pk-unit-${i}`, 'hour');
      expect(new Set(units).size, `package ${i}: ${units.join(', ')}`).toBe(units.length);
    }
    expect(select('d-pk-unit-1').value).toBe('');
  });

  it('saves the units as before: none of their own where they follow the profile', async () => {
    await open(venue([pkg('A', null), pkg('B', 'guest'), pkg('C', 'hour')]));
    el().querySelector<HTMLFormElement>('form.dash__form')!.dispatchEvent(new Event('submit'));
    const put = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/admin/vendors/2'));
    expect(put.request.body.priceUnit).toBeNull();
    expect(put.request.body.packages.map((p: VendorPackageEdit) => p.priceUnit)).toEqual([null, null, 'hour']);
  });

  it('offers villa among a venue’s types, once (2026-12-02)', async () => {
    await open(venue([]));
    const types = [...select('d-vtype').options].map((o) => o.value);
    expect(types).toEqual(['', 'restaurant', 'hall', 'openAir', 'winery', 'hotel', 'villa']);
  });

  it('saves villa as the venue type', async () => {
    await open(venue([]));
    select('d-vtype').value = 'villa';
    select('d-vtype').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    el().querySelector<HTMLFormElement>('form.dash__form')!.dispatchEvent(new Event('submit'));
    const put = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/admin/vendors/2'));
    expect(put.request.body.venueType).toBe('villa');
  });

  it('saves a package that came to match the profile as following it', async () => {
    await open(venue([pkg('C', 'hour')]));
    await changeProfileUnit('hour');
    el().querySelector<HTMLFormElement>('form.dash__form')!.dispatchEvent(new Event('submit'));
    const put = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/admin/vendors/2'));
    expect(put.request.body.priceUnit).toBe('hour');
    expect(put.request.body.packages.map((p: VendorPackageEdit) => p.priceUnit)).toEqual([null]);
  });

  // A website field beside Facebook's (2026-12-05).
  it('shows the saved website in its field', async () => {
    await open({ ...venue([]), website: 'studio.ge' });
    expect(el().querySelector<HTMLInputElement>('#d-web')!.value).toBe('studio.ge');
  });

  it('saves the website typed into its field', async () => {
    await open(venue([]));
    const input = el().querySelector<HTMLInputElement>('#d-web')!;
    input.value = 'https://www.studio.ge';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    el().querySelector<HTMLFormElement>('form.dash__form')!.dispatchEvent(new Event('submit'));
    const put = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/admin/vendors/2'));
    expect(put.request.body.website).toBe('https://www.studio.ge');
  });
});

// The checklist in a business's own dashboard counts a website as a way to reach it, as it
// counts Facebook (2026-12-05).
describe('Dashboard: the profile checklist, in a business’s own dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let httpMock: HttpTestingController;

  async function open(v: VendorDashboard): Promise<void> {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) }, queryParamMap: of(convertToParamMap({})) },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/vendor/me')).flush(v);
    httpMock.match((r) => r.method === 'GET' && r.url.endsWith('/api/vendor/me/photos')).forEach((r) => r.flush([]));
    await fixture.whenStable();
  }

  /** The checklist's "a way to reach you" line: done or still to do. */
  const contactDone = () => {
    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.strength__item')];
    const item = items.find((li) => li.textContent?.includes('dash.strengthContact'));
    expect(item, 'the contact line of the checklist').toBeTruthy();
    return item!.classList.contains('is-done');
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    httpMock.match(() => true);
    localStorage.clear();
  });

  it('counts a website alone as a way to reach the business', async () => {
    await open({ ...venue([]), website: 'studio.ge' });
    expect(contactDone()).toBe(true);
  });

  it('still asks for one when the profile has no way to reach it', async () => {
    await open(venue([]));
    expect(contactDone()).toBe(false);
  });
});
