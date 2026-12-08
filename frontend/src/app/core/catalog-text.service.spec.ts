import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CatalogTextService } from './catalog-text.service';

describe('CatalogTextService', () => {
  let svc: CatalogTextService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    svc = TestBed.inject(CatalogTextService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const pending = () =>
    http.expectOne(
      (r) =>
        r.url.endsWith('/api/catalog/text') &&
        r.params.get('scope') === 'category' &&
        r.params.get('key') === 'fotografi',
    );

  it('answers null where no text is written (404): the page shows its built-in line', () => {
    let result: unknown = 'unset';
    svc.get('category', 'fotografi').subscribe((t) => (result = t));
    pending().flush({ code: 'none' }, { status: 404, statusText: 'Not Found' });
    expect(result).toBeNull();
  });

  it('answers null when the API fails: the text is enrichment, never the page', () => {
    let result: unknown = 'unset';
    svc.get('category', 'fotografi').subscribe((t) => (result = t));
    pending().flush('down', { status: 503, statusText: 'Service Unavailable' });
    expect(result).toBeNull();
  });

  it('passes a written text through', () => {
    let result: { introKa: string | null } | null = null;
    svc.get('category', 'fotografi').subscribe((t) => (result = t));
    pending().flush({
      scope: 'category',
      key: 'fotografi',
      introKa: 'ტექსტი',
      introEn: null,
      faqs: [],
      updatedAt: '2026-12-08',
    });
    expect(result!.introKa).toBe('ტექსტი');
  });
});
