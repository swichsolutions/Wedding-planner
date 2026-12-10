import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChosenInView } from './chosen-in-view.directive';

@Component({
  imports: [ChosenInView],
  template: `
    <nav appChosenInView>
      @for (item of items; track item) {
        <a [attr.aria-current]="chosen() === item ? 'page' : null">{{ item }}</a>
      }
    </nav>
  `,
})
class Host {
  readonly items = ['a', 'b', 'c', 'd', 'e'];
  readonly chosen = signal('a');
}

/** The test DOM has no layout: a row 300px wide at x=0, five children of 200px side by side. */
function layout(row: HTMLElement): { scrolls: ScrollToOptions[] } {
  const scrolls: ScrollToOptions[] = [];
  let scrollLeft = 0;
  Object.defineProperty(row, 'clientWidth', { get: () => 300 });
  Object.defineProperty(row, 'scrollWidth', { get: () => 1000 });
  Object.defineProperty(row, 'scrollLeft', { get: () => scrollLeft });
  row.getBoundingClientRect = () => ({ left: 0, right: 300, width: 300 }) as DOMRect;
  row.scrollTo = ((to: ScrollToOptions) => {
    scrolls.push(to);
    scrollLeft = to.left ?? 0;
  }) as never;
  [...row.children].forEach((child, i) => {
    (child as HTMLElement).getBoundingClientRect = () =>
      ({ left: i * 200 - scrollLeft, right: i * 200 + 200 - scrollLeft, width: 200 }) as DOMRect;
  });
  return { scrolls };
}

describe('appChosenInView', () => {
  let frames: FrameRequestCallback[];
  const runFrames = () => frames.splice(0).forEach((f) => f(0));

  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterEach(() => vi.unstubAllGlobals());

  async function make(chosen: string) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.chosen.set(chosen);
    const row: HTMLElement = fixture.nativeElement.querySelector('nav');
    // lay the row out before the first render's callbacks run
    fixture.detectChanges();
    const { scrolls } = layout(row);
    return { fixture, row, scrolls };
  }

  it('leaves a row alone when its chosen child is already whole on screen', async () => {
    const { fixture, scrolls } = await make('a');
    await fixture.whenStable();
    runFrames();
    expect(scrolls).toEqual([]);
  });

  it('scrolls the row, smoothly, when the choice moves out of sight', async () => {
    const { fixture, scrolls } = await make('a');
    await fixture.whenStable();

    fixture.componentInstance.chosen.set('d'); // 600..800, the row shows 0..300
    fixture.detectChanges();
    await Promise.resolve(); // the observer's turn
    runFrames();

    // the chosen child in the middle: 600 - (300 - 200) / 2
    expect(scrolls).toEqual([{ left: 550, behavior: 'smooth' }]);
  });

  it('does not animate with "reduce motion" on', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { fixture, scrolls } = await make('a');
    await fixture.whenStable();

    fixture.componentInstance.chosen.set('e');
    fixture.detectChanges();
    await Promise.resolve();
    runFrames();

    expect(scrolls).toEqual([{ left: 750, behavior: 'instant' }]);
  });
});
