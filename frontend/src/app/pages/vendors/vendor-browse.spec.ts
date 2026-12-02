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
