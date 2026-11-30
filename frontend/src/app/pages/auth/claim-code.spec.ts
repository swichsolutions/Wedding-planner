import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ClaimCode } from './claim-code';

// No translations are loaded, so the page shows the text keys.
describe('ClaimCode', () => {
  let fixture: ComponentFixture<ClaimCode>;
  let httpMock: HttpTestingController;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const lookup = () => httpMock.expectOne((r) => r.url.endsWith('/api/auth/vendor-code/K7QM-4P2X'));

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [ClaimCode],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ code: 'K7QM-4P2X' })) } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClaimCode);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('says the code does not work when the API refuses it (404)', async () => {
    lookup().flush(null, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(text()).toContain('auth.code.invalidTitle');
    expect(text()).not.toContain('auth.code.failedTitle');
  });

  it('asks to wait, and does not call the code dead, on the rate limit (429)', async () => {
    lookup().flush(null, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(text()).toContain('auth.code.failedTooMany');
    expect(text()).not.toContain('auth.code.invalidTitle');
  });

  it('does not call the code dead when there is no connection or the server fails', async () => {
    lookup().error(new ProgressEvent('error')); // status 0
    await fixture.whenStable();
    expect(text()).toContain('auth.code.failedBody');

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    lookup().flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(text()).toContain('auth.code.failedBody');
    expect(text()).not.toContain('auth.code.invalidTitle');
  });

  it('"try again" checks the same code and opens the profile', async () => {
    lookup().flush(null, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    lookup().flush({ name: 'Test studio', categorySlug: 'fotografi', city: 'თბილისი' });
    await fixture.whenStable();

    expect(text()).toContain('Test studio');
    expect(text()).not.toContain('auth.code.failedTitle');
  });
});
