import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AccountInfo, AccountService } from './account.service';
import { AuthService } from './auth.service';

describe('AccountService', () => {
  let service: AccountService;
  let auth: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AccountService);
    auth = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  /** Signed in with the token a password change is about to end. */
  const signIn = () =>
    auth.renewSession({ token: 'old-jwt', email: 'a@b.ge', roles: ['Couple'], vendorId: null });

  it('GETs the account overview from /api/account/me', () => {
    const payload: AccountInfo = {
      email: 'a@b.ge',
      displayName: 'A',
      roles: ['Couple'],
      hasPassword: true,
      newsOptIn: false,
      emailConfirmed: true,
      emailPending: false,
    };
    let result: AccountInfo | undefined;
    service.getAccount().subscribe((r) => (result = r));

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/account/me'));
    expect(req.request.method).toBe('GET');
    req.flush(payload);

    expect(result).toEqual(payload);
  });

  it('POSTs a password change to /api/account/password with the payload', () => {
    service.changePassword({ currentPassword: 'Old12345', newPassword: 'New12345' }).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/account/password'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ currentPassword: 'Old12345', newPassword: 'New12345' });
    req.flush({ token: 'new-jwt', email: 'a@b.ge', roles: ['Couple'], vendorId: null });
  });

  it('stays signed in after a password change, on the new token', () => {
    signIn();
    service.changePassword({ currentPassword: 'Old12345', newPassword: 'New12345' }).subscribe();

    httpMock
      .expectOne((r) => r.url.endsWith('/api/account/password'))
      .flush({ token: 'new-jwt', email: 'a@b.ge', roles: ['Couple'], vendorId: null });

    expect(auth.token).toBe('new-jwt');
    expect(localStorage.getItem('weddingplanner.auth.token')).toBe('new-jwt'); // survives a reload
    expect(auth.sessionUser()?.email).toBe('a@b.ge');
  });

  it('keeps the current token when the password change is refused', () => {
    signIn();
    let failed = false;
    service
      .changePassword({ currentPassword: 'Wrong123', newPassword: 'New12345' })
      .subscribe({ error: () => (failed = true) });

    httpMock
      .expectOne((r) => r.url.endsWith('/api/account/password'))
      .flush({ code: 'current_incorrect' }, { status: 400, statusText: 'Bad Request' });

    expect(failed).toBe(true);
    expect(auth.token).toBe('old-jwt');
  });

  it('keeps the current token when an older API answers with no body', () => {
    signIn();
    service.changePassword({ currentPassword: 'Old12345', newPassword: 'New12345' }).subscribe();

    httpMock
      .expectOne((r) => r.url.endsWith('/api/account/password'))
      .flush(null, { status: 204, statusText: 'No Content' });

    expect(auth.token).toBe('old-jwt');
  });

  it('PUTs the news-by-e-mail choice to /api/account/news', () => {
    service.setNews(true).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/account/news'));
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ optIn: true });
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('omits the current password when setting one for the first time (null)', () => {
    service.changePassword({ currentPassword: null, newPassword: 'New12345' }).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/account/password'));
    expect(req.request.body).toEqual({ currentPassword: null, newPassword: 'New12345' });
    req.flush({ token: 'new-jwt', email: 'a@b.ge', roles: ['Couple'], vendorId: null });
  });
});
