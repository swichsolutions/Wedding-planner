import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthResponse, AuthService } from './auth.service';

export interface AccountInfo {
  email: string;
  displayName: string | null;
  roles: string[];
  hasPassword: boolean;
  /** Agreed to news and offers by e-mail. */
  newsOptIn: boolean;
}

export interface ChangePasswordPayload {
  currentPassword?: string | null;
  newPassword: string;
}

/** Self-serve account settings for the signed-in user (any role). Token via the interceptor. */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = environment.apiBaseUrl;

  getAccount(): Observable<AccountInfo> {
    return this.http.get<AccountInfo>(`${this.base}/api/account/me`);
  }

  /**
   * Change the password, or set the first one. It signs the account out everywhere else; this
   * browser carries on with the new token in the answer. (An API from before that answers 204
   * with no body and leaves the current token working, so there is nothing to replace.)
   */
  changePassword(payload: ChangePasswordPayload): Observable<AuthResponse | null> {
    return this.http
      .post<AuthResponse | null>(`${this.base}/api/account/password`, payload)
      .pipe(tap((r) => r && this.auth.renewSession(r)));
  }

  /** News and offers by e-mail, on or off. */
  setNews(optIn: boolean): Observable<void> {
    return this.http.put<void>(`${this.base}/api/account/news`, { optIn });
  }
}
