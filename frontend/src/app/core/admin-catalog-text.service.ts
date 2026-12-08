import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { CatalogFaq, CatalogText, CatalogTextScope } from './catalog-text.models';

export interface AdminCatalogTextRow {
  id: number;
  scope: CatalogTextScope;
  key: string;
  hasIntro: boolean;
  faqCount: number;
  updatedAt: string;
}

export interface AdminCatalogText extends CatalogText {
  id: number;
  /** The page's address, or null for a city (no page of its own yet). */
  publicPath: string | null;
}

/** Saved whole: the row for (scope, key) is made or replaced. */
export interface SaveCatalogText {
  scope: CatalogTextScope;
  key: string;
  introKa: string | null;
  introEn: string | null;
  seoTitleKa: string | null;
  seoTitleEn: string | null;
  metaDescriptionKa: string | null;
  metaDescriptionEn: string | null;
  faqs: CatalogFaq[];
}

/** The admin's editor of the catalog pages' text (Admin role; token via interceptor). Errors carry `{ code }`. */
@Injectable({ providedIn: 'root' })
export class AdminCatalogTextService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/admin/catalog-text`;

  list(): Observable<AdminCatalogTextRow[]> {
    return this.http.get<AdminCatalogTextRow[]>(this.base);
  }

  get(id: number): Observable<AdminCatalogText> {
    return this.http.get<AdminCatalogText>(`${this.base}/${id}`);
  }

  save(body: SaveCatalogText): Observable<AdminCatalogText> {
    return this.http.put<AdminCatalogText>(this.base, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
