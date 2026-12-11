import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MessageDraft, MessageService } from './message.service';

const KEY = 'weddingplanner.messageDraft';
const draft = (over: Partial<MessageDraft> = {}): MessageDraft => ({
  vendorId: 7,
  name: 'ნინო',
  phone: '599 12 34 56',
  email: '',
  body: 'გამარჯობა',
  ...over,
});

describe('MessageService', () => {
  let service: MessageService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MessageService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('POSTs a message to /api/messages', () => {
    service.send({ vendorId: 7, senderName: 'ნინო', senderPhone: '599', body: 'გამარჯობა' }).subscribe();
    const req = httpMock.expectOne((r) => r.url.endsWith('/api/messages'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ vendorId: 7, senderName: 'ნინო', senderPhone: '599', body: 'გამარჯობა' });
    req.flush(null);
  });

  it('keeps what was written for its business, until it is forgotten', () => {
    service.rememberDraft(draft());
    expect(service.draftFor(7)).toEqual(draft());
    expect(service.draftFor(7)).toEqual(draft()); // reading does not use it up

    service.forgetDraft();
    expect(service.draftFor(7)).toBeNull();
  });

  it('does not hand a message to another business, and leaves it waiting for its own', () => {
    service.rememberDraft(draft({ vendorId: 7 }));
    expect(service.draftFor(8)).toBeNull();
    expect(service.draftFor(7)).not.toBeNull();
  });

  it('says whether anything is waiting, whichever business it is for', () => {
    expect(service.hasDraft()).toBe(false);
    service.rememberDraft(draft({ vendorId: 8 }));
    expect(service.hasDraft()).toBe(true);
    service.forgetDraft();
    expect(service.hasDraft()).toBe(false);

    sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), at: Date.now() - 61 * 60 * 1000 }));
    expect(service.hasDraft()).toBe(false);
  });

  it('drops a message that waited more than an hour', () => {
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), at: Date.now() - 61 * 60 * 1000 }));
    expect(service.draftFor(7)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('drops what it cannot read, and a message with no text', () => {
    sessionStorage.setItem(KEY, '{not json');
    expect(service.draftFor(7)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();

    sessionStorage.setItem(KEY, JSON.stringify({ ...draft({ body: '   ' }), at: Date.now() }));
    expect(service.draftFor(7)).toBeNull();

    sessionStorage.setItem(KEY, JSON.stringify({ ...draft(), vendorId: 'x', at: Date.now() }));
    expect(service.draftFor(7)).toBeNull();
  });
});
