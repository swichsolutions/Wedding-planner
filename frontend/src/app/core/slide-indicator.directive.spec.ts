import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SlideIndicator } from './slide-indicator.directive';

@Component({
  imports: [SlideIndicator],
  template: `
    @if (shown()) {
      <nav appSlideIndicator [indicatorKey]="key()">
        <button [class.is-active]="active() === 0">one</button>
        <button [class.is-active]="active() === 1">two</button>
      </nav>
    }
  `,
})
class Host {
  readonly shown = signal(true);
  readonly active = signal<number | null>(0);
  readonly key = signal<string | null>(null);
}

/** The test DOM has no layout: give the two buttons the boxes a browser would (100px and 140px wide, side by side). */
function layOut(root: HTMLElement): void {
  const row = root.querySelector('nav')!;
  const boxes = [
    { left: 4, top: 4, width: 100, height: 40 },
    { left: 108, top: 4, width: 140, height: 40 },
  ];
  row.querySelectorAll('button').forEach((button, i) => {
    Object.defineProperties(button, {
      offsetLeft: { get: () => boxes[i].left },
      offsetTop: { get: () => boxes[i].top },
      offsetWidth: { get: () => boxes[i].width },
      offsetHeight: { get: () => boxes[i].height },
      offsetParent: { get: () => row },
    });
  });
}

describe('SlideIndicator', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const row = () => (fixture.nativeElement as HTMLElement).querySelector('nav')!;
  const spot = () => ['--ind-x', '--ind-y', '--ind-w', '--ind-h'].map((p) => row().style.getPropertyValue(p)).join(' ');

  /** Angular's render, the observers' turn, then the frame the directive measures in. */
  async function settle(): Promise<void> {
    TestBed.tick();
    await Promise.resolve();
    vi.advanceTimersByTime(40);
    await Promise.resolve();
  }

  /** Draw the row. The directive measures after the first render, so the boxes are given before it. */
  async function draw(): Promise<void> {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
    layOut(fixture.nativeElement);
    await settle();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the chosen child to its place and size', async () => {
    await draw();
    host.active.set(1);
    await settle();
    expect(row().classList.contains('has-ind')).toBe(true);
    expect(spot()).toBe('108px 4px 140px 40px');

    host.active.set(0);
    await settle();
    expect(spot()).toBe('4px 4px 100px 40px');
  });

  it('moves only after its first placement', async () => {
    await draw();
    host.active.set(1);
    await settle();
    await settle();
    expect(row().classList.contains('ind-anim')).toBe(true);
  });

  it('steps aside when nothing is chosen, so the row falls back to its own look', async () => {
    await draw();
    host.active.set(1);
    await settle();
    host.active.set(null);
    await settle();
    expect(row().classList.contains('has-ind')).toBe(false);
    expect(row().classList.contains('ind-anim')).toBe(false);
  });
});
