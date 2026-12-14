import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../core/auth.service';
import { PageBehind } from '../../core/page-behind.service';
import { Vendor } from '../../core/vendor.models';
import { VendorProfile } from './vendor-profile';

/** A photographer's profile as the API sends it, with the given fields changed. */
const business = (over: Partial<Vendor>) => ({
  id: 7, name: 'Test Studio', slug: 'test-studio-7', categorySlug: 'fotografi', city: 'თბილისი',
  citySlug: 'tbilisi', priceFrom: 1000, bio: 'Wedding photographs.', photos: [], group: 'photo',
  priceUnit: 'event', region: null, servedRegions: [], alsoOffers: [], styles: [], features: [],
  capacityMin: null, capacityMax: null, setting: null, venueType: null, floorPlanUrl: null,
  terms: null, packages: [], acceptsMessages: true, videoLinks: [], reviewCount: 0, rating: null,
  ...over,
});

// A business's website shows on its profile beside Facebook, as a round button, and its
// description keeps the line breaks it was typed with (2026-12-05).
describe('VendorProfile: what the business wrote: its website and description', () => {
  let fixture: ComponentFixture<VendorProfile>;
  let httpMock: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const websiteButton = () => el().querySelector<HTMLAnchorElement>('a.social__btn--web');

  async function open(over: Partial<Vendor>): Promise<void> {
    TestBed.configureTestingModule({
      imports: [VendorProfile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ category: 'fotografi', city: 'tbilisi', slug: 'test-studio-7' })),
            snapshot: { paramMap: convertToParamMap({ category: 'fotografi', city: 'tbilisi', slug: 'test-studio-7' }) },
            queryParamMap: of(convertToParamMap({})),
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VendorProfile);
    await fixture.whenStable();
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/vendors/fotografi/tbilisi/test-studio-7'))
      .flush(business(over));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.clear();
    // The test browser (jsdom) has no matchMedia, which the page asks whether to scroll smoothly.
    // It stays for the whole file: the page asks from an animation frame that can run after a test.
    if (typeof document.defaultView!.matchMedia === 'function') return;
    Object.defineProperty(document.defaultView!, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: () => undefined, removeListener: () => undefined,
        addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
      }),
    });
  });
  afterEach(() => {
    httpMock.match(() => true); // reviews, the view count and anything else the page asks for
    localStorage.clear();
  });

  it('opens a website typed without https:// at its https address, in a new tab', async () => {
    await open({ website: 'studio.ge' });
    const a = websiteButton();
    expect(a).toBeTruthy();
    expect(a!.getAttribute('href')).toBe('https://studio.ge');
    expect(a!.getAttribute('target')).toBe('_blank');
    expect(a!.getAttribute('aria-label')).toBe('profile.website');
  });

  it('keeps a full address as the business typed it', async () => {
    await open({ website: 'http://www.studio.ge/en' });
    expect(websiteButton()!.getAttribute('href')).toBe('http://www.studio.ge/en');
  });

  it('marks the link as the business’s own, as Facebook’s is (no ranking passed on)', async () => {
    await open({ website: 'studio.ge', facebook: 'teststudio' });
    const rel = (a: Element | null) => (a?.getAttribute('rel') ?? '').split(' ').sort();
    expect(rel(websiteButton())).toEqual(['nofollow', 'noopener', 'ugc']);
    expect(rel(websiteButton())).toEqual(rel(el().querySelector('a.social__btn--fb')));
  });

  it('shows the contact buttons for a website alone', async () => {
    await open({ website: 'studio.ge' });
    expect(el().querySelectorAll('.social a').length).toBe(1);
  });

  it('shows no website button when the profile has none', async () => {
    await open({ facebook: 'teststudio' });
    expect(el().querySelector('a.social__btn--fb')).toBeTruthy();
    expect(websiteButton()).toBeNull();
  });

  it('keeps the line breaks of the description as the business typed them', async () => {
    const typed = 'Wedding photographs.\nAll over Georgia.\n\nBook a year ahead.';
    await open({ bio: typed });
    const bio = el().querySelector<HTMLElement>('.about__bio')!;
    expect(bio.textContent).toBe(typed);
    // The page shows them: without this the browser joins the lines into one (2026-12-05).
    expect(getComputedStyle(bio).whiteSpace).toBe('pre-line');
  });

  it('counts a click on the website as a contact, as the other buttons do', async () => {
    await open({ website: 'studio.ge' });
    httpMock.match(() => true); // what the page asked for on opening
    const a = websiteButton()!;
    a.addEventListener('click', (e) => e.preventDefault()); // stay on the page
    a.click();
    httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/vendors/7/track-contact'));
  });
});

// Writing needs a couple's account (2026-12-11). A message written before the account waits in
// the tab; the profile sends it when its writer is back as a couple, and drops it when the form
// is closed by hand.
describe('VendorProfile: a message that waited for an account', () => {
  let fixture: ComponentFixture<VendorProfile>;
  let httpMock: HttpTestingController;
  const KEY = 'weddingplanner.messageDraft';
  const el = () => fixture.nativeElement as HTMLElement;
  const waiting = (vendorId = 7) =>
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ vendorId, name: 'ნინო', phone: '599 12 34 56', email: '', body: 'ადრე დაწერილი', at: Date.now() }),
    );
  const posts = (end: string) => httpMock.match((r) => r.method === 'POST' && r.url.endsWith(end));

  async function open(asCouple: boolean): Promise<void> {
    const route = convertToParamMap({ category: 'fotografi', city: 'tbilisi', slug: 'test-studio-7' });
    TestBed.configureTestingModule({
      imports: [VendorProfile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(route), snapshot: { paramMap: route }, queryParamMap: of(convertToParamMap({})) },
        },
      ],
    });
    if (asCouple) {
      TestBed.inject(AuthService).renewSession({ token: 'jwt', email: 'nino@example.com', roles: ['Couple'], vendorId: null });
    }
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VendorProfile);
    await fixture.whenStable();
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/vendors/fotografi/tbilisi/test-studio-7'))
      .flush(business({}));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => {
    httpMock.match(() => true);
    localStorage.clear();
    sessionStorage.clear();
    document.body.style.overflow = '';
  });

  it('opens the form by itself and sends it once its writer is back as a couple, without counting a second contact', async () => {
    waiting();
    await open(true);

    expect(el().querySelector('.cmodal')).not.toBeNull();
    const sent = posts('/api/messages');
    expect(sent).toHaveLength(1);
    expect(sent[0].request.body).toEqual({ vendorId: 7, senderName: 'ნინო', senderPhone: '599 12 34 56', body: 'ადრე დაწერილი' });
    expect(posts('/track-contact')).toHaveLength(0); // counted when they first pressed the button
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('opens nothing for a visitor, and nothing for a message written to another business', async () => {
    waiting();
    await open(false);
    expect(el().querySelector('.cmodal')).toBeNull();
    expect(posts('/api/messages')).toHaveLength(0);
    TestBed.resetTestingModule();

    waiting(8);
    await open(true);
    expect(el().querySelector('.cmodal')).toBeNull();
    expect(posts('/api/messages')).toHaveLength(0);
  });

  it('drops the waiting message when the form is closed by hand', async () => {
    await open(false);
    el().querySelector<HTMLButtonElement>('button.reach__msg')!.click();
    await fixture.whenStable();
    expect(el().querySelector('.cmodal')).not.toBeNull();
    expect(posts('/track-contact')).toHaveLength(1);

    waiting(); // as the last step's "sign in" or "sign up" leaves it
    el().querySelector<HTMLButtonElement>('.cmodal__close')!.click();
    await fixture.whenStable();

    expect(el().querySelector('.cmodal')).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});

// The arrow above the photos (2026-12-11). Beka opened a profile from a list, pressed the arrow
// and landed on the category's city page: it goes back now, when a page of this site is behind.
describe('VendorProfile: the arrow above the photos', () => {
  let fixture: ComponentFixture<VendorProfile>;
  let httpMock: HttpTestingController;
  const back = vi.fn();
  const el = () => fixture.nativeElement as HTMLElement;
  const arrow = () => el().querySelector<HTMLElement>('.profile__back')!;

  async function open(cameFromOurPage: boolean, over: Partial<Vendor> = {}): Promise<void> {
    const route = convertToParamMap({ category: 'fotografi', city: 'tbilisi', slug: 'test-studio-7' });
    TestBed.configureTestingModule({
      imports: [VendorProfile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        { provide: PageBehind, useValue: { canReturn: signal(cameFromOurPage), back } },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(route), snapshot: { paramMap: route }, queryParamMap: of(convertToParamMap({})) },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VendorProfile);
    await fixture.whenStable();
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/vendors/fotografi/tbilisi/test-studio-7'))
      .flush(business(over));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => back.mockClear());
  afterEach(() => httpMock.match(() => true));

  it('goes back for a visitor who came from a page of this site', async () => {
    await open(true);
    expect(arrow().tagName).toBe('BUTTON');
    expect(arrow().textContent?.trim()).toBe('profile.back');

    arrow().click();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('leads to the category in its city for a visitor who came from outside', async () => {
    await open(false);
    expect(arrow().tagName).toBe('A');
    expect(arrow().getAttribute('href')).toBe('/fotografi/tbilisi');
    expect(arrow().textContent).toContain('თბილისში');
  });

  it('names the city in Georgian when the business typed it in Latin letters', async () => {
    await open(false, { city: 'Tbilisi' });
    expect(arrow().textContent).toContain('თბილისში');
    expect(arrow().textContent).not.toContain('Tbilisi');
    expect(el().querySelector('.info__cat')!.textContent).toContain('თბილისი');
  });
});

// „ასევე სთავაზობს" (2026-12-11): a venue's catering reads as food and catering there, and its
// services (staff, lighting, sound, a coordinator) are listed in that row, not under „დამატებით".
describe('VendorProfile: what a business also offers', () => {
  let fixture: ComponentFixture<VendorProfile>;
  let httpMock: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  /** What a row of the details block lists (label keys: the test has no translations). */
  const listed = (label: string): string[] | null => {
    const row = [...el().querySelectorAll('.facts__row')].find((r) => r.querySelector('dt')?.textContent?.trim() === label);
    return row ? row.querySelector('dd')!.textContent!.split(',').map((s) => s.trim()) : null;
  };

  async function open(over: Partial<Vendor>): Promise<void> {
    const route = convertToParamMap({ category: 'darbazi', city: 'tbilisi', slug: 'test-hall-7' });
    TestBed.configureTestingModule({
      imports: [VendorProfile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(route), snapshot: { paramMap: route }, queryParamMap: of(convertToParamMap({})) },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VendorProfile);
    await fixture.whenStable();
    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/api/vendors/darbazi/tbilisi/test-hall-7'))
      .flush(business({ slug: 'test-hall-7', categorySlug: 'darbazi', group: 'venues', priceUnit: 'guest', ...over }));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => httpMock.match(() => true));

  it('lists a venue’s catering as food and catering, then its services in their own order', async () => {
    await open({ alsoOffers: ['keiteringi'], features: ['parking', 'sound', 'staff'] });
    expect(listed('profile.alsoOffers')).toEqual(['catalog.offers.catering', 'catalog.features.staff', 'catalog.features.sound']);
  });

  it('keeps parking and rooms under the extras, without the services', async () => {
    await open({ alsoOffers: ['keiteringi'], features: ['parking', 'sound', 'accommodation'] });
    expect(listed('profile.extras')).toEqual(['catalog.features.parking', 'catalog.features.accommodation']);
  });

  it('shows the row for services alone, and no empty extras row', async () => {
    await open({ features: ['lighting', 'coordinator'] });
    expect(listed('profile.alsoOffers')).toEqual(['catalog.features.lighting', 'catalog.features.coordinator']);
    expect(listed('profile.extras')).toBeNull();
  });

  it('shows neither row for a venue that ticked nothing', async () => {
    await open({ venueType: 'hall' });
    expect(listed('profile.venueType')).toEqual(['catalog.venueTypes.hall']);
    expect(listed('profile.alsoOffers')).toBeNull();
    expect(listed('profile.extras')).toBeNull();
  });

  it('names another group’s categories and features as before', async () => {
    await open({ categorySlug: 'fotografi', group: 'photo', priceUnit: 'event', alsoOffers: ['videografi'], features: ['drone'] });
    expect(listed('profile.alsoOffers')).toEqual(['category.videographer']);
    expect(listed('profile.extras')).toEqual(['catalog.features.drone']);
  });

  // A band or DJ ticks lighting, sound and „აპარატურა" (2026-12-11): the same row, its genres stay extras.
  it('lists a band’s lighting, sound and equipment as what it also offers', async () => {
    await open({ categorySlug: 'musika', group: 'music', priceUnit: 'event', alsoOffers: ['tsamqvani'], features: ['equipment', 'jazz', 'sound', 'lighting'] });
    expect(listed('profile.alsoOffers')).toEqual([
      'category.host', 'catalog.features.lighting', 'catalog.features.sound', 'catalog.features.equipment',
    ]);
    expect(listed('profile.extras')).toEqual(['catalog.features.jazz']);
  });

  // A car rental's driver (2026-12-14): under „დამატებით", not with what it also offers.
  it('lists a car rental’s driver under the extras, with a driver first whichever was ticked first', async () => {
    await open({ categorySlug: 'transporti', group: 'cars', priceUnit: 'event', features: ['selfDrive', 'withDriver'] });
    expect(listed('profile.extras')).toEqual(['catalog.features.withDriver', 'catalog.features.selfDrive']);
    expect(listed('profile.alsoOffers')).toBeNull();
  });
});
