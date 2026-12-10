import { Directive, ElementRef, OnDestroy, PLATFORM_ID, Renderer2, effect, inject, input } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** How long a number takes to reach its new value, whatever the distance. */
const DURATION_MS = 600;

/**
 * Live regions with a count running inside them, and how many. A screen reader would be told
 * every step of the count, so the region is marked busy until the last number has landed and
 * is then announced once, with the final values.
 */
const counting = new WeakMap<Element, number>();

/**
 * A number that counts to its new value when it changes, so the eye sees that it moved and
 * which way (2026-12-10). The element's text is the directive's: leave the element empty.
 *
 *   <dd class="num" [appCountUp]="sumPaid()" [countFormat]="money"></dd>
 *
 * The first value is written as it is (the server's HTML and the first paint carry the real
 * number), unless `countFromZero` asks for a count from 0. A change that arrives mid-count
 * turns the count towards the new value from wherever it is. "Reduce motion" writes the new
 * value at once.
 */
@Directive({ selector: '[appCountUp]' })
export class CountUp implements OnDestroy {
  readonly value = input.required<number>({ alias: 'appCountUp' });
  /** How a number is written (money, a plain count). Whatever it reads, the text follows. */
  readonly format = input<(n: number) => string>(String, { alias: 'countFormat' });
  /** Count from 0 the first time the number is drawn: for figures that load after the page. */
  readonly fromZero = input(false, { alias: 'countFromZero' });

  private readonly el: HTMLElement = inject(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** The number on screen now, mid-count included; null before the first one. */
  private shown: number | null = null;
  private frame = 0;
  /** The live region held busy for the count running now. */
  private held: Element | null = null;

  constructor() {
    effect(() => {
      const to = this.value();
      const format = this.format();
      const text = format(to); // read here, so a change of language rewrites the text
      const from = this.shown ?? (this.fromZero() ? 0 : to);

      this.stop();
      if (!this.isBrowser || from === to || !Number.isFinite(to) || !Number.isFinite(from) || this.still()) {
        this.write(text);
        this.shown = to;
        return;
      }

      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        const eased = 1 - Math.pow(1 - t, 3); // fast at first, settling on the value
        const n = t >= 1 ? to : Math.round(from + (to - from) * eased);
        this.shown = n;
        this.write(format(n));
        if (t < 1) this.frame = requestAnimationFrame(step);
        else this.stop();
      };
      this.shown = from;
      this.write(format(from));
      this.hold();
      this.frame = requestAnimationFrame(step);
    });
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private stop(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.release();
  }

  private hold(): void {
    const region = this.el.closest('[aria-live]');
    if (!region) return;
    this.held = region;
    counting.set(region, (counting.get(region) ?? 0) + 1);
    region.setAttribute('aria-busy', 'true');
  }

  private release(): void {
    const region = this.held;
    if (!region) return;
    this.held = null;
    const left = (counting.get(region) ?? 1) - 1;
    counting.set(region, left);
    if (left <= 0) region.removeAttribute('aria-busy');
  }

  private still(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private write(text: string): void {
    this.renderer.setProperty(this.el, 'textContent', text);
  }
}
