import { Directive, ElementRef, OnDestroy, afterNextRender, inject, input } from '@angular/core';

/** The chosen child of a row, however that row marks it. */
const CHOSEN = '[aria-selected="true"], [aria-current="page"], [aria-pressed="true"], .is-active';

/** Where a named switch's highlight last sat, and when (see `indicatorKey`). */
const lastSeen = new Map<string, { index: number; at: number }>();
/** A named switch drawn this soon after the last one went away is the same switch on the next page. */
const SAME_SWITCH_MS = 800;

/**
 * The highlight that slides to the chosen half of a switch or the chosen tab of a row, in place
 * of a background that jumps from one to the other (2026-12-10).
 *
 * The directive only measures: it finds the chosen child and writes its place and size to
 * --ind-x / --ind-y / --ind-w / --ind-h on the row. The row's own styles draw and move the
 * shape with the `slide-indicator` mixin (styles/_motion.scss), so each row keeps its own look.
 * Browser only: the server's HTML and the first paint show the chosen child's own background,
 * and the highlight takes over at the same spot, without a jump.
 */
@Directive({ selector: '[appSlideIndicator]' })
export class SlideIndicator implements OnDestroy {
  /**
   * For a switch whose halves are separate pages (sign-up: couple | business). Each page draws
   * its own switch, so the name lets the new one start its highlight where the old one's was
   * and slide from there.
   */
  readonly key = input<string | null>(null, { alias: 'indicatorKey' });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private mutations?: MutationObserver;
  private sizes?: ResizeObserver;
  private watched: Element | null = null;
  private frame = 0;
  private placed = false;
  private chosenIndex = -1;

  constructor() {
    afterNextRender(() => {
      if (typeof MutationObserver === 'undefined') return;
      this.mutations = new MutationObserver(() => this.schedule());
      this.mutations.observe(this.host, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'aria-selected', 'aria-current', 'aria-pressed'],
      });
      if (typeof ResizeObserver !== 'undefined') {
        // the row grows or shrinks with the window, a late font, another language
        this.sizes = new ResizeObserver(() => this.schedule());
        this.sizes.observe(this.host);
      }
      this.place();
    });
  }

  ngOnDestroy(): void {
    if (!this.mutations) return; // never ran in a browser
    cancelAnimationFrame(this.frame);
    this.mutations.disconnect();
    this.sizes?.disconnect();
    const key = this.key();
    if (key && this.chosenIndex >= 0) lastSeen.set(key, { index: this.chosenIndex, at: performance.now() });
  }

  private schedule(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.place();
    });
  }

  private place(): void {
    const chosen = this.host.querySelector<HTMLElement>(CHOSEN);
    if (!chosen || !chosen.offsetWidth) {
      // nothing chosen, or the row is hidden: back to the chosen child's own background
      this.host.classList.remove('has-ind', 'ind-anim');
      this.placed = false;
      this.chosenIndex = -1;
      return;
    }

    if (chosen !== this.watched) {
      if (this.watched) this.sizes?.unobserve(this.watched);
      this.sizes?.observe(chosen); // a heavier weight when chosen makes it wider
      this.watched = chosen;
    }
    this.chosenIndex = Array.prototype.indexOf.call(this.host.children, chosen);

    if (this.placed) {
      this.put(chosen);
      return;
    }
    this.placed = true;

    const key = this.key();
    const before = key ? lastSeen.get(key) : undefined;
    const from =
      before && before.index !== this.chosenIndex && performance.now() - before.at < SAME_SWITCH_MS
        ? (this.host.children[before.index] as HTMLElement | undefined)
        : undefined;

    if (from?.offsetWidth) {
      // the same switch on the page we came from: start on the half that was chosen there
      this.put(from);
      this.host.classList.add('has-ind');
      void this.host.offsetWidth; // the start is drawn before the move begins
      this.host.classList.add('ind-anim');
      this.put(chosen);
    } else {
      this.put(chosen);
      this.host.classList.add('has-ind');
      requestAnimationFrame(() => this.host.classList.add('ind-anim'));
    }
  }

  /** Write one child's place and size, counted from the row's own corner. */
  private put(el: HTMLElement): void {
    let x = el.offsetLeft;
    let y = el.offsetTop;
    if (el.offsetParent !== this.host) {
      // a child wrapped in something, or a row that isn't its children's frame of reference
      const row = this.host.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      x = box.left - row.left - this.host.clientLeft + this.host.scrollLeft;
      y = box.top - row.top - this.host.clientTop + this.host.scrollTop;
    }
    const style = this.host.style;
    style.setProperty('--ind-x', `${x}px`);
    style.setProperty('--ind-y', `${y}px`);
    style.setProperty('--ind-w', `${el.offsetWidth}px`);
    style.setProperty('--ind-h', `${el.offsetHeight}px`);
  }
}
