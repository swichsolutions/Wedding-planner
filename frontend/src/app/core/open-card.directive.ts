import { Directive, ElementRef, inject } from '@angular/core';

import { cssTimeMs } from './photo-flight';

/**
 * A question that opens in its own place (2026-12-11; the reel's "expand the same element", as
 * the profile's photo does): the card itself grows until its answer fits, and shrinks back.
 *
 * Put `appOpenCard` on a `<details>`. Without it, and until the page's scripts run, the card is
 * the browser's own `<details>`: it opens at once, and the answer is in the page for search
 * engines and for "find in page" either way. The directive only takes the click on the summary
 * and moves the card's height between its two sizes (`--dur-slide`, `--ease-out`).
 *
 * While the card shrinks it carries `is-closing`, so the styles can turn the mark back when the
 * way back starts, not when it ends (`open` stays until the answer is out of sight).
 *
 * "Reduce motion" leaves the click to the browser: the switch in styles/_base.scss does not
 * reach a movement started from script.
 */
@Directive({
  selector: 'details[appOpenCard]',
  host: { '(click)': 'toggle($event)' },
})
export class OpenCard {
  private readonly card: HTMLDetailsElement = inject(ElementRef<HTMLDetailsElement>).nativeElement;
  private moving: Animation[] = [];
  private closing = false;

  protected toggle(event: Event): void {
    const summary = this.card.querySelector<HTMLElement>(':scope > summary');
    if (!summary || !(event.target instanceof Node) || !summary.contains(event.target)) return;
    if (typeof this.card.animate !== 'function') return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (this.card.open && !this.closing) this.close(summary);
    else this.open(summary);
  }

  private open(summary: HTMLElement): void {
    // read before the running movement is dropped: a card caught on its way back starts from there
    const from = this.card.offsetHeight;
    this.stop();
    this.closing = false;
    this.card.classList.remove('is-closing');
    this.card.open = true;
    this.move(from, this.card.offsetHeight, this.answer(summary), [0, 1], () => undefined);
  }

  private close(summary: HTMLElement): void {
    const from = this.card.offsetHeight;
    this.stop();
    this.closing = true;
    this.card.classList.add('is-closing');
    this.move(from, this.closedHeight(summary), this.answer(summary), [1, 0], () => {
      this.card.open = false;
      this.closing = false;
      this.card.classList.remove('is-closing');
    });
  }

  /** The card with its answer away: the summary, and the card's own edge and padding. */
  private closedHeight(summary: HTMLElement): number {
    const style = getComputedStyle(this.card);
    const px = (v: string): number => parseFloat(v) || 0;
    return (
      summary.offsetHeight +
      px(style.borderTopWidth) +
      px(style.borderBottomWidth) +
      px(style.paddingTop) +
      px(style.paddingBottom)
    );
  }

  private answer(summary: HTMLElement): HTMLElement[] {
    return Array.from(this.card.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== summary);
  }

  private move(from: number, to: number, answer: HTMLElement[], fade: [number, number], done: () => void): void {
    const style = getComputedStyle(this.card);
    const timing = {
      duration: cssTimeMs(style.getPropertyValue('--dur-slide')) ?? 260,
      easing: style.getPropertyValue('--ease-out').trim() || 'ease-out',
    };
    // the answer is cut at the card's edge while the card is between its sizes
    this.card.style.overflow = 'hidden';
    const height = this.card.animate({ height: [`${from}px`, `${to}px`] }, timing);
    this.moving = [height, ...answer.map((el) => el.animate({ opacity: fade }, timing))];
    height.onfinish = () => {
      this.moving = [];
      this.card.style.overflow = '';
      done();
    };
  }

  private stop(): void {
    for (const a of this.moving) {
      a.onfinish = null;
      a.cancel();
    }
    this.moving = [];
    this.card.style.overflow = '';
  }
}
