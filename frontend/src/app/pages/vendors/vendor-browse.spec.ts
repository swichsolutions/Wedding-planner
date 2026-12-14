import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VendorBrowse } from './vendor-browse';

// The search stayed on after its words were deleted, until "Search" was pressed with the box
// empty (2026-12-02). An emptied box now drops it at once; new words still wait for the button.
describe('VendorBrowse: the search box', () => {
  let fixture: ComponentFixture<VendorBrowse>;
  let httpMock: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;
  const box = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#cat-q')!;

  /** The catalog at /vendors with these query parameters, its vendor list answered. */
  async function open(query: Record<string, string>): Promise<void> {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [VendorBrowse],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: new BehaviorSubject(convertToParamMap(query)),
            paramMap: new BehaviorSubject(convertToParamMap({})),
            snapshot: { queryParamMap: convertToParamMap(query), paramMap: convertToParamMap({}) },
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.inject(Router).navigate = navigate as unknown as Router['navigate'];
    fixture = TestBed.createComponent(VendorBrowse);
    await fixture.whenStable();
    for (const req of httpMock.match((r) => r.url.includes('/api/vendors'))) req.flush([]);
    await fixture.whenStable();
  }

  /** The visitor changes what the box holds, without pressing anything. */
  function type(text: string): void {
    box().value = text;
    box().dispatchEvent(new Event('input'));
  }

  /** The query-parameter changes the page asked the router for, in order. */
  const asked = () => navigate.mock.calls.map(([, extras]) => extras?.queryParams);

  afterEach(() => {
    httpMock.match(() => true);
    localStorage.clear();
  });

  it('shows the search that is on', async () => {
    await open({ q: 'ფოტო' });
    expect(box().value).toBe('ფოტო');
  });

  it('drops the search as soon as the box is emptied, keeping the other filters', async () => {
    await open({ q: 'ფოტო', region: 'kakheti' });
    type('');
    expect(asked()).toEqual([{ q: null }]);
    expect(navigate.mock.calls[0][1]).toMatchObject({ queryParamsHandling: 'merge' });
  });

  it('treats a box left with only spaces as empty', async () => {
    await open({ q: 'ფოტო' });
    type('   ');
    expect(asked()).toEqual([{ q: null }]);
  });

  it('waits for the button before searching for new words', async () => {
    await open({ q: 'ფოტო' });
    type('ფოტოგ');
    type('თამადა');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does nothing when the box is emptied and no search was on', async () => {
    await open({});
    type('x');
    type('');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('still searches when the button is pressed', async () => {
    await open({});
    box().value = '  თამადა ';
    (fixture.nativeElement as HTMLElement).querySelector('form.cat__search')!.dispatchEvent(new Event('submit'));
    expect(asked()).toEqual([{ q: 'თამადა' }]);
  });
});

// The ten groups are one row of picture tiles (2026-12-13): a link each, with the group's own
// picture and its name. Where the row is wider than the window it scrolls sideways, and a mouse
// gets the carousels' "next" ring to move it.
describe('VendorBrowse: the row of group tiles', () => {
  let fixture: ComponentFixture<VendorBrowse>;
  let httpMock: HttpTestingController;
  /** What the row's size observer was given: the test calls it once the row has a "size". */
  let measure: (() => void) | undefined;
  const el = () => fixture.nativeElement as HTMLElement;
  const tiles = () => [...el().querySelectorAll<HTMLAnchorElement>('.cat__groups a.cat__group')];
  const row = () => el().querySelector<HTMLElement>('.cat__groups')!;
  const ring = () => el().querySelector<HTMLButtonElement>('.cat__groups-next button');

  /** The catalog at this address segment (none: /vendors), its requests answered. */
  async function open(slug: string | null): Promise<void> {
    localStorage.clear();
    measure = undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          measure = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const params = convertToParamMap(slug ? { slug } : {});
    TestBed.configureTestingModule({
      imports: [VendorBrowse],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: new BehaviorSubject(convertToParamMap({})),
            paramMap: new BehaviorSubject(params),
            snapshot: { queryParamMap: convertToParamMap({}), paramMap: params },
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VendorBrowse);
    await fixture.whenStable();
    for (const req of httpMock.match((r) => r.url.includes('/api/vendors'))) req.flush([]);
    // the page's own text (none written) and, on a category's page, its articles (none)
    for (const req of httpMock.match(() => true)) req.flush(req.request.url.includes('/api/content') ? [] : null);
    await fixture.whenStable();
  }

  /** The row as the browser would lay it out: this wide, holding this much, scrolled this far. */
  function layout(clientWidth: number, scrollWidth: number, scrollLeft = 0): ReturnType<typeof vi.fn> {
    const scrollTo = vi.fn();
    Object.defineProperties(row(), {
      clientWidth: { configurable: true, value: clientWidth },
      scrollWidth: { configurable: true, value: scrollWidth },
      scrollLeft: { configurable: true, value: scrollLeft },
      scrollTo: { configurable: true, value: scrollTo },
    });
    measure?.();
    fixture.detectChanges();
    return scrollTo;
  }

  afterEach(() => {
    httpMock.match(() => true);
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows every group as a link with its picture, after the tile for the whole catalog', async () => {
    await open(null);
    expect(tiles().map((a) => a.getAttribute('href'))).toEqual([
      '/vendors',
      '/sivrtseebi-da-kveba',
      '/foto-da-video',
      '/dekori-da-qvavilebi',
      '/musika-da-gartoba',
      '/torti-da-tkbileuli',
      '/samosi',
      '/aqsesuarebi',
      '/silamaze-da-momzadeba',
      '/saqortsilo-manqanebi',
      '/skhva-momsakhurebebi',
    ]);
    // one picture per group (the first tile shows four of them), each with a name beside it
    expect(tiles().map((a) => a.querySelectorAll('img').length)).toEqual([4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(tiles().every((a) => a.querySelector('.cat__group-name')!.textContent!.trim().length > 0)).toBe(true);
    // the names carry the meaning: the pictures are silent for a screen reader
    expect([...row().querySelectorAll('img')].every((img) => img.getAttribute('alt') === '')).toBe(true);
  });

  it('takes the pictures of the two groups whose files have an older name', async () => {
    await open(null);
    const src = (i: number) => tiles()[i].querySelector('img')!.getAttribute('src');
    expect(src(1)).toBe('/media/cat/venues-300.webp');
    expect(src(7)).toBe('/media/cat/rings-300.webp'); // accessories
    expect(src(9)).toBe('/media/cat/transport-300.webp'); // wedding cars
  });

  it('marks the whole catalog as the chosen tile on /vendors', async () => {
    await open(null);
    expect(tiles().map((a) => a.getAttribute('aria-current'))).toEqual(['page', ...Array(10).fill(null)]);
    expect(tiles()[0].classList.contains('is-on')).toBe(true);
  });

  it("marks a group's tile on its own page and on the page of one of its categories", async () => {
    await open('foto-da-video');
    expect(tiles().findIndex((a) => a.getAttribute('aria-current') === 'page')).toBe(2);
    TestBed.resetTestingModule();
    await open('floristi');
    expect(tiles().findIndex((a) => a.getAttribute('aria-current') === 'page')).toBe(3);
    expect(tiles().filter((a) => a.classList.contains('is-on')).length).toBe(1);
  });

  it('has no "next" ring while the whole row fits', async () => {
    await open(null);
    layout(1400, 1400);
    expect(ring()).toBeNull();
  });

  it('moves a row that does not fit one step on, and from its end back to the start', async () => {
    await open(null);
    let scrollTo = layout(1000, 1400);
    expect(ring()).not.toBeNull();
    ring()!.click();
    expect(scrollTo).toHaveBeenCalledWith({ left: 600, behavior: 'smooth' });

    scrollTo = layout(1000, 1400, 400); // at its end
    ring()!.click();
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'smooth' });
  });

  it('takes the ring away again when the window grows wide enough', async () => {
    await open(null);
    layout(1000, 1400);
    expect(ring()).not.toBeNull();
    layout(1400, 1400);
    expect(ring()).toBeNull();
  });
});

// A car rental ticks „მძღოლით", „მძღოლის გარეშე" or both (2026-12-14). The couple picks one answer
// in one chip: two toggles would find only the rentals that offer both when both were on.
describe('VendorBrowse: the driver of a car', () => {
  let fixture: ComponentFixture<VendorBrowse>;
  let httpMock: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;
  /** The features each vendor list asked for, in order. */
  let listed: (string | null)[];
  const chip = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('app-filter-chip[name="driver"]');
  const select = () => chip()!.querySelector<HTMLSelectElement>('select')!;

  /** The catalog at this address segment with these query parameters, its requests answered. */
  async function open(slug: string | null, query: Record<string, string> = {}): Promise<void> {
    localStorage.clear();
    listed = [];
    const params = convertToParamMap(slug ? { slug } : {});
    TestBed.configureTestingModule({
      imports: [VendorBrowse],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: new BehaviorSubject(convertToParamMap(query)),
            paramMap: new BehaviorSubject(params),
            snapshot: { queryParamMap: convertToParamMap(query), paramMap: params },
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.inject(Router).navigate = navigate as unknown as Router['navigate'];
    fixture = TestBed.createComponent(VendorBrowse);
    await fixture.whenStable();
    for (const req of httpMock.match((r) => r.url.includes('/api/vendors'))) {
      listed.push(req.request.params.get('features'));
      req.flush([]);
    }
    for (const req of httpMock.match(() => true)) req.flush(req.request.url.includes('/api/content') ? [] : null);
    await fixture.whenStable();
  }

  /** The visitor picks a row of the chip's list ('' is „ნებისმიერი"). */
  function pick(value: string): void {
    select().value = value;
    select().dispatchEvent(new Event('change'));
  }

  const asked = () => navigate.mock.calls.map(([, extras]) => extras?.queryParams);

  afterEach(() => {
    httpMock.match(() => true);
    localStorage.clear();
  });

  it('stands on the cars’ page and on their group’s, with the two answers after „ნებისმიერი"', async () => {
    await open('transporti');
    expect([...select().options].map((o) => o.value)).toEqual(['', 'withDriver', 'selfDrive']);
    TestBed.resetTestingModule();
    await open('saqortsilo-manqanebi');
    expect(chip()).not.toBeNull();
  });

  it('is not on car decoration’s page, nor on any other', async () => {
    for (const slug of ['manqanis-gaformeba', 'kaba', 'darbazi', null]) {
      await open(slug);
      expect(chip(), String(slug)).toBeNull();
      TestBed.resetTestingModule();
    }
  });

  it('asks the list for the answer chosen, and shows it as chosen', async () => {
    await open('transporti', { features: 'selfDrive' });
    expect(listed).toEqual(['selfDrive']);
    expect(select().value).toBe('selfDrive');
    expect(chip()!.classList.contains('is-used')).toBe(true);
  });

  it('replaces one answer with the other, never keeps both', async () => {
    await open('transporti', { features: 'withDriver' });
    pick('selfDrive');
    pick('');
    // (the router is a stand-in here, so the address still says „მძღოლით" at the second pick)
    expect(asked()).toEqual([{ features: 'selfDrive' }, { features: null }]);
  });

  it('does not narrow car decoration by a driver the category link carried over', async () => {
    await open('manqanis-gaformeba', { features: 'withDriver' });
    expect(listed).toEqual([null]);
  });
});
