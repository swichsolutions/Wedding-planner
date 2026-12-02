import { Component, ElementRef, Injector, OnDestroy, afterNextRender, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';

import { AccountService } from '../../core/account.service';
import { AuthService, defaultRouteFor } from '../../core/auth.service';
import { LanguageService } from '../../i18n/language.service';
import { pageTitle } from '../../core/page-title';

type Stage = 'checking' | 'done' | 'invalid' | 'failed';

/**
 * Where the "confirm your e-mail" link lands (?uid=&token=, 2026-12-02). The page posts what the
 * link carried and says how it went. Nobody has to be signed in: the mail is often opened on
 * another device. A link that is too old (7 days) or from before a password change is a dead end
 * with a way to a new one; a check that could not be made at all (no connection) is not called a
 * dead link, and can be tried again.
 */
@Component({
  selector: 'app-confirm-email',
  imports: [RouterLink, TranslatePipe],
  host: { class: 'theme-brand' },
  styleUrl: './password-reset.scss',
  // The result's heading takes focus so a screen reader reads it; it is not a control, so no ring.
  styles: `
    #ce-result:focus {
      outline: none;
    }
  `,
  template: `
    <section class="auth">
      <div class="auth__card">
        @switch (stage()) {
          @case ('checking') {
            <h1>{{ 'emailConfirm.pageTitle' | translate }}</h1>
            <p class="auth__intro" role="status">{{ 'emailConfirm.checking' | translate }}</p>
          }
          @case ('done') {
            <h1 id="ce-result" tabindex="-1">{{ 'emailConfirm.doneTitle' | translate }}</h1>
            <p class="auth__intro">{{ 'emailConfirm.doneBody' | translate }}</p>
            @if (signedIn()) {
              <a class="btn btn--primary" [routerLink]="home()">{{ 'emailConfirm.continue' | translate }}</a>
            } @else {
              <a class="btn btn--primary" routerLink="/login">{{ 'auth.login' | translate }}</a>
            }
          }
          @case ('invalid') {
            <h1 id="ce-result" tabindex="-1">{{ 'emailConfirm.invalidTitle' | translate }}</h1>
            @if (signedIn()) {
              <p class="auth__intro">{{ 'emailConfirm.invalidBodySignedIn' | translate }}</p>
              <button class="btn btn--primary" type="button" (click)="sendNew()" [disabled]="sending()">
                {{ 'emailConfirm.resend' | translate }}
              </button>
              @if (sent(); as s) {
                <p class="auth__intro" role="status">{{ 'emailConfirm.' + s | translate }}</p>
              }
            } @else {
              <p class="auth__intro">{{ 'emailConfirm.invalidBody' | translate }}</p>
              <a class="btn btn--primary" routerLink="/login">{{ 'auth.login' | translate }}</a>
            }
          }
          @case ('failed') {
            <h1 id="ce-result" tabindex="-1">{{ 'emailConfirm.failedTitle' | translate }}</h1>
            <p class="auth__intro">{{ (tooMany() ? 'pwReset.tooMany' : 'emailConfirm.failedBody') | translate }}</p>
            <button class="btn btn--primary" type="button" (click)="check()">{{ 'emailConfirm.tryAgain' | translate }}</button>
          }
        }
      </div>
    </section>
  `,
})
export class ConfirmEmail implements OnDestroy {
  private readonly accountApi = inject(AccountService);
  private readonly auth = inject(AuthService);
  private readonly lang = inject(LanguageService);
  private readonly meta = inject(Meta);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  /** The server renders "checking"; the link is used in the browser (the call is rate-limited per visitor). */
  protected readonly stage = signal<Stage>('checking');
  protected readonly tooMany = signal(false);
  protected readonly sending = signal(false);
  protected readonly sent = signal<'sent' | 'tooSoon' | 'error' | null>(null);
  protected readonly signedIn = () => !!this.auth.user();
  protected readonly home = () => defaultRouteFor(this.auth.user()!);

  private readonly uid: string;
  private readonly token: string;

  constructor() {
    pageTitle('emailConfirm.pageTitle');
    this.meta.updateTag({ name: 'robots', content: 'noindex' });
    // The address carries the token: don't hand it to another site as a Referer.
    this.meta.updateTag({ name: 'referrer', content: 'no-referrer' });

    const params = inject(ActivatedRoute).snapshot.queryParamMap;
    this.uid = params.get('uid') ?? '';
    this.token = params.get('token') ?? '';
    afterNextRender(() => this.check(), { injector: this.injector });
  }

  ngOnDestroy(): void {
    this.meta.removeTag('name="referrer"');
  }

  protected check(): void {
    if (!this.uid || !this.token) {
      this.show('invalid');
      return;
    }
    this.stage.set('checking');
    this.accountApi.confirmEmail(this.uid, this.token).subscribe({
      next: () => this.show('done'),
      error: (err: HttpErrorResponse) => {
        this.tooMany.set(err.status === 429);
        this.show(err.status === 400 ? 'invalid' : 'failed');
      },
    });
  }

  protected sendNew(): void {
    this.sending.set(true);
    this.sent.set(null);
    this.accountApi.sendEmailConfirmation(this.lang.current()).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set('sent');
      },
      error: (err: HttpErrorResponse) => {
        this.sending.set(false);
        this.sent.set(err.status === 429 ? 'tooSoon' : 'error');
      },
    });
  }

  private show(stage: Stage): void {
    this.stage.set(stage);
    afterNextRender(() => (this.host.nativeElement.querySelector('#ce-result') as HTMLElement | null)?.focus(), {
      injector: this.injector,
    });
  }
}
