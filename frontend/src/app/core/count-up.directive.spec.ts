import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CountUp } from './count-up.directive';

@Component({
  imports: [CountUp],
  template: `
    <div aria-live="polite">
      <span id="sum" [appCountUp]="value()" [countFormat]="money"></span>
    </div>
    <span id="zero" [appCountUp]="value()" [countFromZero]="true"></span>
  `,
})
class Host {
  readonly value = signal(1000);
  readonly unit = signal('₾');
  readonly money = (n: number): string => `${n} ${this.unit()}`;
}

describe('CountUp', () => {
  let host: Host;
  let root: HTMLElement;
  const sum = () => root.querySelector('#sum')!.textContent;
  const zero = () => root.querySelector('#zero')!.textContent;
  const region = () => root.querySelector('[aria-live]')!;

  function setup(reduceMotion = false): void {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduceMotion && q.includes('reduce') }));
    const fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    root = fixture.nativeElement;
    TestBed.tick();
  }

  /** Set a new value and let the effect start its count. */
  function change(to: number): void {
    host.value.set(to);
    TestBed.tick();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes the first value as it is, in its format', () => {
    setup();
    expect(sum()).toBe('1000 ₾');
    expect(region().hasAttribute('aria-busy')).toBe(false);
  });

  it('counts to a new value through values in between, and lands on it exactly', () => {
    setup();
    change(3000);
    expect(sum()).toBe('1000 ₾'); // still the old value: the count starts from it

    vi.advanceTimersByTime(200);
    const mid = Number(sum()!.split(' ')[0]);
    expect(mid).toBeGreaterThan(1000);
    expect(mid).toBeLessThan(3000);

    vi.advanceTimersByTime(600);
    expect(sum()).toBe('3000 ₾');
  });

  it('keeps the live region quiet while counting and lets it speak once after', () => {
    setup();
    change(3000);
    expect(region().getAttribute('aria-busy')).toBe('true');
    vi.advanceTimersByTime(800);
    expect(region().hasAttribute('aria-busy')).toBe(false);
  });

  it('turns towards a newer value from wherever the count is', () => {
    setup();
    change(3000);
    vi.advanceTimersByTime(200);
    const mid = Number(sum()!.split(' ')[0]);

    change(0);
    expect(Number(sum()!.split(' ')[0])).toBe(mid); // no jump back to 1000 or on to 3000
    vi.advanceTimersByTime(800);
    expect(sum()).toBe('0 ₾');
    expect(region().hasAttribute('aria-busy')).toBe(false);
  });

  it('counts from 0 the first time when asked to', () => {
    setup();
    expect(zero()).toBe('0');
    vi.advanceTimersByTime(800);
    expect(zero()).toBe('1000');
  });

  it('follows what the format reads (a change of language) without counting', () => {
    setup();
    host.unit.set('GEL');
    TestBed.tick();
    expect(sum()).toBe('1000 GEL');
  });

  it('writes the new value at once under "reduce motion"', () => {
    setup(true);
    expect(zero()).toBe('1000');
    change(3000);
    expect(sum()).toBe('3000 ₾');
    expect(region().hasAttribute('aria-busy')).toBe(false);
  });
});
