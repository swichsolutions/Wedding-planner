import { DOCUMENT } from '@angular/common';
import { ApplicationRef, Component, NgZone, afterNextRender, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { SlideIndicator } from '../../core/slide-indicator.directive';

/**
 * "I'm planning a wedding | I'm a vendor": the two sign-ups as one switch, at the top of both
 * sign-up cards. Before 2026-11-28 the vendor sign-up was a small line at the very bottom of the
 * couple's card and of the sign-in window, and a tester told to "register as a vendor" could not
 * find it: the header's only "register" button opens the couple's form. Whoever lands on the
 * wrong form now sees the other one at eye level.
 *
 * Two links, not tabs: each half is its own page (/signup, /register). The white highlight
 * still slides from one half to the other: the switch on the new page starts it where the old
 * page's was (core/slide-indicator.directive.ts, `indicatorKey`).
 *
 * The card turns over with the switch (2026-12-12, from a reel Beka sent, "3D flip pricing"):
 * the form's card turns on its upright axis and comes round as the other form, and on wide
 * screens the photo beside it fades into the other page's photo. The two forms are two pages, so the
 * browser's view transition carries it: it keeps a picture of the old card while the new page
 * is drawn (the movement itself is in styles/_components.scss, `html.role-flip`). The links
 * are walked here, not by routerLink, because the page change has to happen inside that
 * transition. A browser without view transitions, or "reduce motion", changes pages plainly.
 */
@Component({
  selector: 'app-signup-role',
  imports: [TranslatePipe, SlideIndicator],
  template: `
    <nav class="role" appSlideIndicator indicatorKey="signup-role" [attr.aria-label]="'role.label' | translate">
      <a href="/signup" (click)="go($event, 'couple')" [attr.aria-current]="current() === 'couple' ? 'page' : null">
        {{ 'role.couple' | translate }}
      </a>
      <a href="/register" (click)="go($event, 'vendor')" [attr.aria-current]="current() === 'vendor' ? 'page' : null">
        {{ 'role.vendor' | translate }}
      </a>
    </nav>
  `,
  styles: `
    @use 'motion';

    // The sign-up cards have to fit one screen (styles/_components.scss, section.auth), so the
    // switch is low and the gap under it follows the window's height.
    .role {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 3px;
      padding: 3px;
      margin-bottom: clamp(0.375rem, 1.3vh, 1.25rem);
      border-radius: var(--radius-pill);
      background: var(--paper-deep, #f0ece6);

      @include motion.slide-indicator("a[aria-current='page']") {
        border-radius: var(--radius-pill);
        background: var(--paper-white, #fff);
        box-shadow: var(--shadow-xs);
      }
    }

    a {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: clamp(28px, 3.9vh, 38px);
      padding-inline: var(--space-3);
      border-radius: var(--radius-pill);
      font-size: var(--fs-caption);
      font-weight: var(--fw-medium);
      line-height: 1.2;
      text-align: center;
      text-decoration: none;
      color: var(--color-text-secondary);
      transition: color var(--dur-fast) var(--ease-out), background var(--dur-fast) var(--ease-out);

      &:hover {
        color: var(--ink);
      }

      &[aria-current='page'] {
        background: var(--paper-white, #fff);
        color: var(--ink);
        font-weight: var(--fw-semibold);
        box-shadow: var(--shadow-xs);
      }
    }

    // phones: nothing has to fit one screen there, and a finger needs more room
    @media (max-width: 1023.98px) {
      a {
        min-height: 44px;
        padding-inline: var(--space-1); // a half is 125-140px on a phone; on the narrowest the longer one takes two lines
      }
    }
  `,
})
export class SignupRole {
  /** Which of the two sign-ups this card is. */
  readonly current = input.required<'couple' | 'vendor'>();

  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly app = inject(ApplicationRef);
  /** One turn at a time: a second click while the page is turning is dropped. */
  private static turning = false;

  protected go(event: MouseEvent, to: 'couple' | 'vendor'): void {
    // a new tab, a new window: the browser's own business
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (to === this.current() || SignupRole.turning) return;

    const walk = () =>
      this.router.navigate([to === 'couple' ? '/signup' : '/register'], {
        queryParamsHandling: to === 'couple' ? 'preserve' : undefined,
      });

    const doc = this.doc;
    const calm = !!doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof doc.startViewTransition !== 'function' || calm) {
      void walk();
      return;
    }

    SignupRole.turning = true;
    const root = doc.documentElement;
    const done = () => {
      root.classList.remove('role-flip');
      delete root.dataset['flipTo'];
      SignupRole.turning = false;
    };
    // The other form's code comes first: the page stands still from the moment its picture is
    // taken until the new one is drawn, and that must not wait for a download.
    const code: Promise<unknown> = to === 'couple' ? import('../../pages/auth/signup') : import('../../pages/auth/register');
    void code
      .catch(() => null)
      .then(() => {
        root.dataset['flipTo'] = to;
        root.classList.add('role-flip');
        const turn = doc.startViewTransition(() =>
          this.zone.run(() =>
            walk().then(
              () =>
                new Promise<void>((drawn) => {
                  afterNextRender(() => drawn(), { injector: this.app.injector });
                  setTimeout(drawn, 400); // never hold the page for a drawing that does not come
                }),
            ),
          ),
        );
        turn.ready.catch(() => null); // a turn the browser gave up on is a plain page change
        turn.finished.then(done, done);
      });
  }
}
