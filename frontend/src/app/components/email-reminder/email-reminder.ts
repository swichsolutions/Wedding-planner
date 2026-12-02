import { Component, Injector, afterNextRender, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslatePipe } from '@ngx-translate/core';

import { AccountInfo, AccountService } from '../../core/account.service';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../i18n/language.service';

/**
 * "Confirm your e-mail" (2026-12-02): shown to an account that was sent a confirmation link at
 * sign-up and has not opened it yet. The account works without it; the reminder only says the
 * link is waiting and offers to send it again. It sits on the pages a signed-in person lands on
 * (the organizer, the business dashboard, the account page), never on `/`, which is the same for
 * everyone.
 */
@Component({
  selector: 'app-email-reminder',
  imports: [TranslatePipe],
  template: `
    @if (email(); as address) {
      <aside class="emr" role="status">
        <p class="emr__text">
          <strong>{{ 'emailConfirm.title' | translate }}</strong>
          {{ 'emailConfirm.body' | translate: { email: address } }}
          @if (vendor()) {
            {{ 'emailConfirm.vendorNote' | translate }}
          }
        </p>
        <div class="emr__act">
          <button type="button" class="btn btn--ghost" (click)="send()" [disabled]="busy()">
            {{ 'emailConfirm.resend' | translate }}
          </button>
          @if (state(); as s) {
            <span class="emr__state" [class.is-error]="s !== 'sent'" aria-live="polite">{{ 'emailConfirm.' + s | translate }}</span>
          }
        </div>
      </aside>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .emr {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3) var(--space-5);
      margin-block: var(--space-4);
      padding: var(--space-4) var(--space-5);
      border-radius: var(--radius-md, 8px);
      background: var(--paper-deep, #f0ece6);
      color: var(--ink, #302b2d);
    }

    .emr__text {
      flex: 1 1 18rem;
      margin: 0;
      font-size: var(--fs-body-sm, 0.9375rem);
      line-height: 1.5;
      overflow-wrap: anywhere;
    }

    .emr__text strong {
      display: block;
      font-weight: var(--fw-semibold, 600);
    }

    .emr__act {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }

    .emr__state {
      font-size: var(--fs-caption, 0.8125rem);
      color: var(--color-text-secondary, #585454);
    }

    .emr__state.is-error {
      color: var(--color-danger, #a3312b);
    }
  `,
})
export class EmailReminder {
  private readonly accountApi = inject(AccountService);
  private readonly auth = inject(AuthService);
  private readonly lang = inject(LanguageService);

  /** The business dashboard adds one sentence: the profile is published once the address is confirmed. */
  readonly vendor = input(false);
  /**
   * The account, when the page around has loaded it already (the account page): null while it is
   * loading. Left out, the reminder asks for it itself.
   */
  readonly known = input<AccountInfo | null | undefined>(undefined);

  /** The address waiting to be confirmed; null when there is nothing to show. */
  protected readonly email = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly state = signal<'sent' | 'tooSoon' | 'error' | null>(null);

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      const known = this.known();
      if (known !== undefined) {
        this.email.set(known?.emailPending ? known.email : null);
        return;
      }
      // In the browser only: the server doesn't know who is signed in.
      untracked(() =>
        afterNextRender(
          () => {
            if (!this.auth.user()) return;
            this.accountApi.getAccount().subscribe({
              next: (a) => this.email.set(a.emailPending ? a.email : null),
              error: () => this.email.set(null), // quiet: it is only a reminder
            });
          },
          { injector },
        ),
      );
    });
  }

  protected send(): void {
    this.busy.set(true);
    this.state.set(null);
    this.accountApi.sendEmailConfirmation(this.lang.current()).subscribe({
      next: () => {
        this.busy.set(false);
        this.state.set('sent');
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.state.set(err.status === 429 ? 'tooSoon' : 'error');
      },
    });
  }
}
