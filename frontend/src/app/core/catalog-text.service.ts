import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Observable, catchError, of, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import { CatalogText, CatalogTextScope } from './catalog-text.models';

/**
 * The editorial text of a catalog page, read beside the page's list. Enrichment only: a page
 * without one (404), a slow API or any failure answers null and the page shows its built-in lines.
 */
@Injectable({ providedIn: 'root' })
export class CatalogTextService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/catalog/text`;
  /** As in VendorService: a slow API may not hold a server render up. */
  private readonly limitMs = isPlatformServer(inject(PLATFORM_ID)) ? 4000 : 20000;

  get(scope: CatalogTextScope, key: string): Observable<CatalogText | null> {
    return this.http.get<CatalogText>(this.base, { params: { scope, key } }).pipe(
      timeout(this.limitMs),
      catchError(() => of(null)),
    );
  }
}
