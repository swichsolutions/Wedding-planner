import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OpenCard } from './open-card.directive';

@Component({
  imports: [OpenCard],
  template: `
    <details appOpenCard>
      <summary><span>Question</span></summary>
      <p>Answer</p>
    </details>
  `,
})
class Host {}

interface Move {
  el: HTMLElement;
  frames: PropertyIndexedKeyframes;
  timing: KeyframeAnimationOptions;
  anim: { onfinish: (() => void) | null; cancel: ReturnType<typeof vi.fn> };
}

/**
 * The test DOM has no layout and no animations: the card is 58px closed (a 56px summary and two
 * 1px edges) and 144px open, and every movement asked for is kept in `moves` to be ended by hand.
 */
function setUp(): { card: HTMLDetailsElement; summary: HTMLElement; answer: HTMLElement; moves: Move[] } {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const card: HTMLDetailsElement = fixture.nativeElement.querySelector('details');
  const summary: HTMLElement = card.querySelector('summary')!;
  const answer: HTMLElement = card.querySelector('p')!;
  const moves: Move[] = [];
  for (const el of [card, answer]) {
    el.animate = ((frames: PropertyIndexedKeyframes, timing: KeyframeAnimationOptions) => {
      const anim = { onfinish: null, cancel: vi.fn() };
      moves.push({ el, frames, timing, anim });
      return anim;
    }) as never;
  }
  Object.defineProperty(card, 'offsetHeight', { get: () => (card.open ? 144 : 58) });
  Object.defineProperty(summary, 'offsetHeight', { get: () => 56 });
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    borderTopWidth: '1px',
    borderBottomWidth: '1px',
    paddingTop: '0px',
    paddingBottom: '0px',
    // the live build writes the token its own way: `260ms` in the source is `.26s` there
    getPropertyValue: (name: string) => (name === '--dur-slide' ? '.26s' : name === '--ease-out' ? ' ease-out ' : ''),
  } as never);
  return { card, summary, answer, moves };
}

/** A click the browser would act on; true when nothing stopped it. */
const click = (el: HTMLElement): boolean => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

describe('appOpenCard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens by growing from the closed height to the open one', () => {
    const { card, summary, answer, moves } = setUp();

    const left = click(summary.querySelector('span')!);

    expect(left).toBe(false);
    expect(card.open).toBe(true);
    expect(moves.map((m) => m.el)).toEqual([card, answer]);
    expect(moves[0].frames).toEqual({ height: ['58px', '144px'] });
    expect(moves[0].timing).toEqual({ duration: 260, easing: 'ease-out' });
    expect(moves[1].frames).toEqual({ opacity: [0, 1] });
    expect(card.style.overflow).toBe('hidden');

    moves[0].anim.onfinish!();
    expect(card.style.overflow).toBe('');
    expect(card.open).toBe(true);
  });

  it('stays open until the way back ends, and says it is closing from the start', () => {
    const { card, summary, moves } = setUp();
    click(summary);
    moves[0].anim.onfinish!();

    click(summary);

    expect(card.open).toBe(true);
    expect(card.classList.contains('is-closing')).toBe(true);
    expect(moves[2].frames).toEqual({ height: ['144px', '58px'] });
    expect(moves[3].frames).toEqual({ opacity: [1, 0] });

    moves[2].anim.onfinish!();
    expect(card.open).toBe(false);
    expect(card.classList.contains('is-closing')).toBe(false);
    expect(card.style.overflow).toBe('');
  });

  it('a card caught on its way back opens again', () => {
    const { card, summary, moves } = setUp();
    click(summary);
    moves[0].anim.onfinish!();
    click(summary); // closing, not ended

    click(summary);

    expect(moves[2].anim.cancel).toHaveBeenCalled();
    expect(moves[2].anim.onfinish).toBeNull(); // the dropped way back must not close the card later
    expect(card.classList.contains('is-closing')).toBe(false);
    expect(card.open).toBe(true);
    // the test card has no height between its two sizes: caught "open", it ends open
    expect(moves[4].frames).toEqual({ height: ['144px', '144px'] });
  });

  it('leaves the click to the browser under "reduce motion"', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    const { summary, moves } = setUp();

    expect(click(summary)).toBe(true);
    expect(moves).toEqual([]);
  });

  it('takes no click on the answer', () => {
    const { card, summary, answer, moves } = setUp();
    click(summary);
    moves[0].anim.onfinish!();

    expect(click(answer)).toBe(true);
    expect(moves.length).toBe(2);
    expect(card.open).toBe(true);
  });
});
