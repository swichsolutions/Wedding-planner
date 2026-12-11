import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationStart, Router } from '@angular/router';

/**
 * Controls the global sign-in modal (Zola/Knot-style popup). The navbar "Sign in"
 * opens it; the LoginModal component (mounted once at app root) renders it.
 */
@Injectable({ providedIn: 'root' })
export class AuthModalService {
  readonly isOpen = signal(false);
  /**
   * Opened on the way to something only a couple's account does (writing to a business): under
   * "no account yet?" the window offers the couple's sign-up alone, not the choice between the
   * two accounts, which there leads a business nowhere.
   */
  readonly coupleOnly = signal(false);
  private closedAt = Number.NEGATIVE_INFINITY;

  constructor() {
    // Back/forward (or any navigation) with the modal open must not leave the
    // overlay floating over the new page. The component watches isOpen and runs
    // its own cleanup (cancel in-flight login, reset form) on this transition.
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      inject(Router).events.subscribe((e) => {
        if (e instanceof NavigationStart) this.isOpen.set(false);
      });
    }
  }

  open(opts: { coupleOnly?: boolean } = {}): void {
    this.coupleOnly.set(!!opts.coupleOnly);
    this.isOpen.set(true);
  }

  close(): void {
    if (this.isOpen()) this.closedAt = Date.now();
    this.isOpen.set(false);
  }

  /**
   * True during the very key press or click that closed the window. A page whose own dialog
   * can sit under this window (the profile's message form, at its last step) asks before it
   * acts on Escape, so one press closes one thing: this window's handler runs first and by
   * then `isOpen` already says no.
   */
  closedJustNow(): boolean {
    return Date.now() - this.closedAt < 80;
  }
}
