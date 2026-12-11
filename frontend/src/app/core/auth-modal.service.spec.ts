import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { AuthModalService } from './auth-modal.service';

describe('AuthModalService', () => {
  const service = () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.inject(AuthModalService);
  };

  it('offers both sign-ups unless it was opened for something only a couple does', () => {
    const modal = service();
    modal.open();
    expect(modal.isOpen()).toBe(true);
    expect(modal.coupleOnly()).toBe(false);
    modal.close();

    modal.open({ coupleOnly: true });
    expect(modal.coupleOnly()).toBe(true);
    modal.close();

    // the next plain opening (the header's "sign in") is back to both
    modal.open();
    expect(modal.coupleOnly()).toBe(false);
  });

  it('knows for a moment that it has just been closed, so one Escape closes one thing', () => {
    const modal = service();
    expect(modal.closedJustNow()).toBe(false);
    modal.open();
    modal.close();
    expect(modal.isOpen()).toBe(false);
    expect(modal.closedJustNow()).toBe(true);
  });
});
