import { DestroyRef, Directive, ElementRef, afterNextRender, inject, output } from '@angular/core';

/**
 * Says when a scrolling row has come to rest (a business's photos, 2026-12-03): `scrollSettled`
 * fires once per swipe, after the finger and the snap are done, never during the slide.
 *
 * Why not a `(scroll)` binding: without zone.js every bound event redraws the component, and a
 * scroll fires every frame, so the whole profile page was redrawn while the photo slid and the
 * slide stuttered on an iPhone. This listens passively and outside Angular's bindings, and only
 * the one settled event reaches the page. `scrollend` where the browser has it; elsewhere
 * (older Safari) a short pause in the scroll events.
 */
@Directive({ selector: '[appScrollSettled]' })
export class ScrollSettled {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly scrollSettled = output<HTMLElement>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const host = this.el.nativeElement;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const settle = () => {
        clearTimeout(timer);
        timer = undefined;
        this.scrollSettled.emit(host);
      };
      const onScroll = () => {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      };
      host.addEventListener('scroll', onScroll, { passive: true });
      host.addEventListener('scrollend', settle);
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        host.removeEventListener('scroll', onScroll);
        host.removeEventListener('scrollend', settle);
      });
    });
  }
}
