import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, describe, expect, it } from 'vitest';

import { ConfirmEmail } from './confirm-email';

// No translations are loaded, so the page shows the text keys.
describe('ConfirmEmail', () => {
  let fixture: ComponentFixture<ConfirmEmail>;
  let httpMock: HttpTestingController;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const use = () => httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/auth/confirm-email'));

  async function open(query: Record<string, string>): Promise<void> {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [ConfirmEmail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ConfirmEmail);
    await fixture.whenStable();
  }

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('posts what the link carried and says the address is confirmed', async () => {
    await open({ uid: 'u1', token: 'tok' });
    const req = use();
    expect(req.request.body).toEqual({ userId: 'u1', token: 'tok' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(text()).toContain('emailConfirm.doneTitle');
    // nobody is signed in here: the way on is to sign in
    expect(text()).toContain('auth.login');
  });

  it('calls a refused link (400) dead and points to signing in for a new one', async () => {
    await open({ uid: 'u1', token: 'old' });
    use().flush({ code: 'invalid_token' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();

    expect(text()).toContain('emailConfirm.invalidTitle');
    expect(text()).toContain('emailConfirm.invalidBody');
  });

  it('does not call the link dead when the check could not be made, and tries again', async () => {
    await open({ uid: 'u1', token: 'tok' });
    use().error(new ProgressEvent('error')); // status 0
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.failedTitle');
    expect(text()).not.toContain('emailConfirm.invalidTitle');

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    use().flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.doneTitle');
  });

  it('says to wait on the rate limit (429)', async () => {
    await open({ uid: 'u1', token: 'tok' });
    use().flush(null, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(text()).toContain('pwReset.tooMany');
    expect(text()).not.toContain('emailConfirm.invalidTitle');
  });

  it('asks nothing of the API for an address without the link parts', async () => {
    await open({});
    expect(text()).toContain('emailConfirm.invalidTitle');
  });
});
