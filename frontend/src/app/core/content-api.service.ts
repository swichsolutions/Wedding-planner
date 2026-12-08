import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Observable, catchError, of, throwError, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import { ContentDetail, ContentKind, ContentSummary } from './content.models';

/** Published editorial content from the API (the admin editor writes it). */
@Injectable({ providedIn: 'root' })
export class ContentApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/content`;
  /** As in VendorService: a slow API may not hold a server render up. */
  private readonly limitMs = isPlatformServer(inject(PLATFORM_ID)) ? 4000 : 20000;

  list(type?: ContentKind, topic?: string, limit?: number): Observable<ContentSummary[]> {
    const params: Record<string, string> = {};
    if (type) params['type'] = type;
    if (topic) params['topic'] = topic;
    if (limit) params['limit'] = String(limit);
    return this.http.get<ContentSummary[]>(this.base, { params }).pipe(timeout(this.limitMs));
  }

  /** The published pages about one catalog category, newest first; nothing on any failure (enrichment). */
  forCategory(categorySlug: string, limit = 3): Observable<ContentSummary[]> {
    return this.http
      .get<ContentSummary[]>(this.base, { params: { category: categorySlug, limit: String(limit) } })
      .pipe(
        timeout(this.limitMs),
        catchError(() => of([] as ContentSummary[])),
      );
  }

  /** null when there's no such published page (404); other failures still error. */
  get(type: ContentKind, slug: string): Observable<ContentDetail | null> {
    return this.http.get<ContentDetail>(`${this.base}/${type}/${encodeURIComponent(slug)}`).pipe(
      timeout(this.limitMs),
      catchError((err: HttpErrorResponse) => (err.status === 404 ? of(null) : throwError(() => err))),
    );
  }
}
