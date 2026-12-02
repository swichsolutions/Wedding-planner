import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AccountInfo } from '../../core/account.service';
import { EmailReminder } from './email-reminder';

const account = (over: Partial<AccountInfo> = {}): AccountInfo => ({
  email: 'studio@example.com',
  displayName: null,
  roles: ['Vendor'],
  hasPassword: true,
  newsOptIn: false,
  emailConfirmed: false,
  emailPending: true,
  ...over,
});

// No translations are loaded, so the reminder shows the text keys.
describe('EmailReminder', () => {
  let fixture: ComponentFixture<EmailReminder>;
  let httpMock: HttpTestingController;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [EmailReminder],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EmailReminder);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('shows for an account that has a link waiting', async () => {
    fixture.componentRef.setInput('known', account());
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.title');
  });

  it('stays away once the address is confirmed, and for accounts that were never asked', async () => {
    fixture.componentRef.setInput('known', account({ emailConfirmed: true, emailPending: false }));
    await fixture.whenStable();
    expect(text()).not.toContain('emailConfirm.title');

    fixture.componentRef.setInput('known', account({ emailConfirmed: false, emailPending: false }));
    await fixture.whenStable();
    expect(text()).not.toContain('emailConfirm.title');
  });

  it('adds the line about publishing on the business dashboard only', async () => {
    fixture.componentRef.setInput('known', account());
    await fixture.whenStable();
    expect(text()).not.toContain('emailConfirm.vendorNote');

    fixture.componentRef.setInput('vendor', true);
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.vendorNote');
  });

  it('sends the mail again and says so; inside the pause it says to wait', async () => {
    fixture.componentRef.setInput('known', account());
    await fixture.whenStable();
    const button = () => (fixture.nativeElement as HTMLElement).querySelector('button')!;
    const send = () => httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/account/confirm-email'));

    button().click();
    send().flush(null, { status: 202, statusText: 'Accepted' });
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.sent');

    button().click();
    send().flush({ code: 'too_soon' }, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();
    expect(text()).toContain('emailConfirm.tooSoon');
  });

  it('asks for nothing on its own while nobody is signed in', async () => {
    await fixture.whenStable();
    expect(text()).not.toContain('emailConfirm.title');
  });
});
