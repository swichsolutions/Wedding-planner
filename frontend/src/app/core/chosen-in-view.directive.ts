import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/** What marks the chosen child of a row (the same marks `appSlideIndicator` reads). */
const CHOSEN = '[aria-current="page"], [aria-selected="true"], [aria-pressed="true"], .is-on, .is-active';

/**
 * A row that scrolls sideways shows its chosen child (2026-12-10).
 *
 * On a phone the catalog's row of groups is five screens wide and starts at its left end, so
 * on /dekori the chosen group was out of sight and nothing said which one the page was showing.
 * Put `appChosenInView` on the row: when the page opens, and whenever the choice changes, the
 * row scrolls (only itself, never the page) until the chosen child is in its middle. A row that
 * does not scroll, or whose chosen child is already whole on screen, is left alone.
 */
@Directive({ selector: '[appChosenInView]' })
export class ChosenInView {
  private readonly row: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private frame = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.show(false);
      if (typeof MutationObserver === 'undefined') return;
      const watch = new MutationObserver(() => {
        // many attributes change in one tick: look once, after them all
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.show(true));
      });
      watch.observe(this.row, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'aria-current', 'aria-selected', 'aria-pressed'],
      });
      destroyRef.onDestroy(() => {
        watch.disconnect();
        cancelAnimationFrame(this.frame);
      });
    });
  }

  private show(smooth: boolean): void {
    const chosen = this.row.querySelector<HTMLElement>(CHOSEN);
    if (!chosen || this.row.scrollWidth <= this.row.clientWidth) return;
    const row = this.row.getBoundingClientRect();
    const el = chosen.getBoundingClientRect();
    if (el.left >= row.left && el.right <= row.right) return;
    const left = this.row.scrollLeft + (el.left - row.left) - (row.width - el.width) / 2;
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.row.scrollTo({ left: Math.max(0, left), behavior: smooth && !calm ? 'smooth' : 'instant' });
  }
}
