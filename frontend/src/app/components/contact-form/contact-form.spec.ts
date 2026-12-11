import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, describe, expect, it } from 'vitest';

import { AuthModalService } from '../../core/auth-modal.service';
import { AuthService, AuthUser } from '../../core/auth.service';
import { MessageService } from '../../core/message.service';
import { ContactForm } from './contact-form';

const COUPLE: AuthUser = { email: 'nino@example.com', roles: ['Couple'], vendorId: null };
const BUSINESS: AuthUser = { email: 'studio@example.com', roles: ['Vendor'], vendorId: 3 };

// Writing needs a couple's account, asked for at the last step. No translations are loaded, so
// the form shows the text keys.
describe('ContactForm', () => {
  let fixture: ComponentFixture<ContactForm>;
  let httpMock: HttpTestingController;
  let user: WritableSignal<AuthUser | null>;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const posts = () => httpMock.match((r) => r.method === 'POST' && r.url.endsWith('/api/messages'));

  async function setup(who: AuthUser | null, vendorId = 7): Promise<void> {
    user = signal(who);
    TestBed.configureTestingModule({
      imports: [ContactForm],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'signup', children: [] }]),
        provideTranslateService(),
        {
          provide: AuthService,
          useValue: {
            user,
            isAuthenticated: computed(() => !!user()),
            isCouple: computed(() => user()?.roles.includes('Couple') ?? false),
          },
        },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ContactForm);
    fixture.componentRef.setInput('vendorId', vendorId);
    await fixture.whenStable();
  }

  function type(id: string, value: string): void {
    const input = el().querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + id)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function write(over: { name?: string; phone?: string; body?: string } = {}): Promise<void> {
    type('cf-name', over.name ?? 'ნინო');
    type('cf-phone', over.phone ?? '599 12 34 56');
    type('cf-body', over.body ?? 'გამარჯობა, 14 სექტემბერს თავისუფალი ხართ?');
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('tells a visitor that an account comes next, and offers to continue', async () => {
    await setup(null);
    expect(text()).toContain('contact.accountHint');
    expect(el().querySelector('button[type="submit"]')!.textContent).toContain('contact.continue');
  });

  it('asks a visitor for an account instead of sending, and keeps nothing until they choose a way', async () => {
    await setup(null);
    await write();

    expect(posts()).toHaveLength(0);
    expect(text()).toContain('contact.stepTitle');
    expect(el().querySelector('form')).toBeNull();
    // someone who stops here has not asked for anything to be sent later
    expect(TestBed.inject(MessageService).draftFor(7)).toBeNull();
  });

  it('keeps the message for after sign-up, which comes back to this page', async () => {
    await setup(null);
    await write();

    const link = el().querySelector<HTMLAnchorElement>('.cstep__actions a')!;
    expect(link.getAttribute('href')).toBe('/signup?returnUrl=%2F');
    link.click();
    await fixture.whenStable();

    expect(TestBed.inject(MessageService).draftFor(7)).toEqual({
      vendorId: 7,
      name: 'ნინო',
      phone: '599 12 34 56',
      email: '',
      body: 'გამარჯობა, 14 სექტემბერს თავისუფალი ხართ?',
    });
    expect(posts()).toHaveLength(0);
  });

  it('does not ask for an account while the form is not filled in', async () => {
    await setup(null);
    await write({ phone: '' });

    expect(text()).not.toContain('contact.stepTitle');
    expect(text()).toContain('contact.contactRequired');
    expect(TestBed.inject(MessageService).draftFor(7)).toBeNull();
  });

  it('sends the message once the visitor has signed in through the window', async () => {
    await setup(null);
    await write();

    el().querySelector<HTMLButtonElement>('.cstep__actions button')!.click();
    expect(TestBed.inject(AuthModalService).isOpen()).toBe(true);
    // the window offers the couple's sign-up alone: a business account could not send this
    expect(TestBed.inject(AuthModalService).coupleOnly()).toBe(true);
    // kept from here: the sign-in window has its own way out to sign-up
    expect(TestBed.inject(MessageService).draftFor(7)?.body).toBe('გამარჯობა, 14 სექტემბერს თავისუფალი ხართ?');

    user.set(COUPLE);
    await fixture.whenStable();

    const [req] = posts();
    expect(req.request.body).toEqual({
      vendorId: 7,
      senderName: 'ნინო',
      senderPhone: '599 12 34 56',
      body: 'გამარჯობა, 14 სექტემბერს თავისუფალი ხართ?',
    });
    req.flush(null);
    await fixture.whenStable();

    expect(text()).toContain('contact.sentTitle');
    expect(TestBed.inject(MessageService).draftFor(7)).toBeNull();
  });

  it('goes back to the text from the last step, with the text still there', async () => {
    await setup(null);
    await write({ body: 'პირველი ვარიანტი' });
    el().querySelector<HTMLButtonElement>('.cstep__actions button')!.click(); // "sign in" keeps it…

    el().querySelector<HTMLButtonElement>('.cstep__back')!.click(); // …and turning back drops it
    await fixture.whenStable();

    expect(el().querySelector<HTMLTextAreaElement>('#cf-body')!.value).toBe('პირველი ვარიანტი');
    expect(posts()).toHaveLength(0);
    expect(TestBed.inject(MessageService).draftFor(7)).toBeNull();
  });

  it('sends a couple’s message at once, and offers the account’s e-mail as a way to answer', async () => {
    await setup(COUPLE);
    expect(text()).not.toContain('contact.accountHint');
    expect(el().querySelector('button[type="submit"]')!.textContent).toContain('contact.send');
    expect(el().querySelector<HTMLInputElement>('#cf-email')!.value).toBe('nino@example.com');

    await write();
    const [req] = posts();
    expect(req.request.body.senderEmail).toBe('nino@example.com');
    req.flush(null);
    await fixture.whenStable();
    expect(text()).toContain('contact.sentTitle');
  });

  it('sends what was written before sign-up when its writer comes back as a couple', async () => {
    sessionStorage.setItem(
      'weddingplanner.messageDraft',
      JSON.stringify({ vendorId: 7, name: 'ნინო', phone: '599 12 34 56', email: '', body: 'ადრე დაწერილი', at: Date.now() }),
    );
    await setup(COUPLE);

    const [req] = posts();
    expect(req.request.body).toEqual({ vendorId: 7, senderName: 'ნინო', senderPhone: '599 12 34 56', body: 'ადრე დაწერილი' });
    req.flush(null);
    await fixture.whenStable();

    expect(text()).toContain('contact.sentTitle');
    expect(sessionStorage.getItem('weddingplanner.messageDraft')).toBeNull();
  });

  it('leaves a message written to another business alone', async () => {
    sessionStorage.setItem(
      'weddingplanner.messageDraft',
      JSON.stringify({ vendorId: 8, name: 'ნინო', phone: '599', email: '', body: 'სხვას', at: Date.now() }),
    );
    await setup(COUPLE, 7);

    expect(posts()).toHaveLength(0);
    expect(el().querySelector<HTMLTextAreaElement>('#cf-body')!.value).toBe('');
    expect(sessionStorage.getItem('weddingplanner.messageDraft')).not.toBeNull();
  });

  it('tells a business account that it cannot write, and shows no form', async () => {
    await setup(BUSINESS);
    expect(text()).toContain('contact.coupleOnly');
    expect(el().querySelector('form')).toBeNull();
  });

  it('says so when too many messages were sent, and keeps the text', async () => {
    await setup(COUPLE);
    await write({ body: 'კიდევ ერთი' });
    posts()[0].flush('Too many messages today.', { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(text()).toContain('contact.tooMany');
    expect(el().querySelector<HTMLTextAreaElement>('#cf-body')!.value).toBe('კიდევ ერთი');
  });

  it('keeps the text when the session has run out, for after the sign-in that follows', async () => {
    await setup(COUPLE);
    await write({ body: 'სესია ამოიწურა' });
    posts()[0].flush(null, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(TestBed.inject(MessageService).draftFor(7)?.body).toBe('სესია ამოიწურა');
  });
});
