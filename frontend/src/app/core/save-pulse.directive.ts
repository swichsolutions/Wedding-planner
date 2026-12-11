import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/**
 * A save that went through is seen on the button that sent it (2026-12-11, from the reel's
 * "pulse to confirm"): a ring leaves the button's edge once and fades, and the "saved" note
 * beside it draws its tick (`.save-pulse` and `.saved-note` in styles/_components.scss).
 *
 * `[appSavePulse]="saved()"` on the button. It plays when the value turns true while the button
 * is on the page: not for a button that arrives saved (a tab opened again), and not after a
 * failure, which leaves the value false. Pressing the button again while nothing changed starts
 * a new ring only if the page sets the value false and then true again, as a real save does.
 *
 * The ring is an outline, so it leaves alone the press (which moves `scale`) and the focus ring
 * (a box-shadow). "Reduce motion" shortens it to nothing (styles/_base.scss).
 */
@Directive({
  selector: '[appSavePulse]',
  host: { '(animationend)': 'ended($event)' },
})
export class SavePulse {
  /** True while the last save went through. */
  readonly appSavePulse = input(false);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private last: boolean | undefined;

  constructor() {
    effect(() => {
      const on = this.appSavePulse();
      const before = this.last;
      this.last = on;
      if (on && before === false) this.play();
    });
  }

  private play(): void {
    const el = this.el.nativeElement;
    // a save that comes back while the last ring is still out starts a new one
    el.classList.remove('save-pulse');
    void el.offsetWidth;
    el.classList.add('save-pulse');
  }

  protected ended(e: AnimationEvent): void {
    if (e.target === this.el.nativeElement && e.animationName === 'save-pulse') {
      this.el.nativeElement.classList.remove('save-pulse');
    }
  }
}
