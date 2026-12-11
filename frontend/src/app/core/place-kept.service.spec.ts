import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, NavigationStart, Router, Scroll } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlaceKept } from './place-kept.service';

// The place a page was left at must survive a reload (2026-12-11: a list opened again from a
// reloaded profile came back at its top). The tab's history is played here by hand: `entries`
// are its entries' states, `open` is the one the browser is on.
describe('PlaceKept: the place a page was left at, through a reload', () => {
  let events: Subject<unknown>;
  let entries: Record<string, unknown>[];
  let open: number;
  let scrollY: number;
  let pageHeight: number;
  let scrolled: ScrollToOptions[];
  let id: number;

  /** A load of the app: after a reload the service is new and remembers nothing itself. */
  function load(): void {
    TestBed.resetTestingModule();
    events = new Subject();
    id = 0;
    const location = {
      getState: () => entries[open],
      path: () => '/somewhere',
      replaceState: (_path: string, _query: string, state: Record<string, unknown>) => (entries[open] = state),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events } },
        { provide: Location, useValue: location },
      ],
    });
    TestBed.inject(PlaceKept);
  }

  /** A link is pressed: the navigation starts on the page being left, then a new entry is open. */
  function follow(url: string): void {
    events.next(new NavigationStart(++id, url, 'imperative'));
    entries.splice(open + 1, entries.length, {});
    open = entries.length - 1;
    events.next(new NavigationEnd(id, url, url));
  }

  /** Back or forward: the browser is on the other entry before the router hears of it. */
  function go(steps: number, url: string, routerSays: [number, number] | null): void {
    open += steps;
    events.next(new NavigationStart(++id, url, 'popstate', entries[open] as never));
    const end = new NavigationEnd(id, url, url);
    events.next(end);
    events.next(new Scroll(end, routerSays, null));
  }

  /** The page as first opened in a load (a typed address, or the reload itself). */
  function arrive(url: string): void {
    events.next(new NavigationStart(++id, url, 'imperative'));
    events.next(new NavigationEnd(id, url, url));
  }

  const frames = (n = 3): void => {
    for (let i = 0; i < n; i++) vi.advanceTimersToNextFrame();
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    entries = [{}];
    open = 0;
    scrollY = 0;
    pageHeight = 6000;
    scrolled = [];
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(700);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => pageHeight);
    vi.spyOn(window, 'scrollTo').mockImplementation(((o: ScrollToOptions) => void scrolled.push(o)) as never);
    load();
    arrive('/fotografi');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('notes the place in the entry a link leaves, beside whatever the entry already holds', () => {
    entries[0] = { ...entries[0], wpBehind: { url: null, steps: 0 } };
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    expect(entries[0]['wpPlace']).toBe(608);
    expect(entries[0]['wpBehind']).toEqual({ url: null, steps: 0 });
  });

  it('leaves a page of this load to the router, which still remembers it', () => {
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    go(-1, '/fotografi', [0, 608]);
    frames();
    expect(scrolled).toEqual([]);
  });

  it('after a reload puts the list back where it was, though the router says "the top"', () => {
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    scrollY = 0;

    load(); // the profile is reloaded
    arrive('/fotografi/tbilisi/studio');
    go(-1, '/fotografi', [0, 0]); // the router's numbers started again: it hands back another page's place
    frames();
    expect(scrolled).toEqual([{ top: 608, behavior: 'instant' }]);
  });

  it('waits for a list that has not got its cards yet, and stops waiting when the visitor moves', () => {
    scrollY = 2400;
    follow('/fotografi/tbilisi/studio');
    load();
    arrive('/fotografi/tbilisi/studio');

    pageHeight = 900; // only the heading and "loading" so far
    go(-1, '/fotografi', [0, 0]);
    frames();
    expect(scrolled).toEqual([]);
    pageHeight = 6000; // the cards are in
    frames();
    expect(scrolled).toEqual([{ top: 2400, behavior: 'instant' }]);

    // the same again, but the visitor scrolls while the list is still short
    scrolled.length = 0;
    follow('/fotografi/tbilisi/other');
    load();
    arrive('/fotografi/tbilisi/other');
    pageHeight = 900;
    go(-1, '/fotografi', [0, 0]);
    frames();
    window.dispatchEvent(new Event('wheel'));
    pageHeight = 6000;
    frames();
    expect(scrolled).toEqual([]);
  });

  it('settles for the end of a page that never grows that tall', () => {
    scrollY = 2400;
    follow('/fotografi/tbilisi/studio');
    load();
    arrive('/fotografi/tbilisi/studio');
    pageHeight = 1500; // a filter now leaves three cards
    go(-1, '/fotografi', [0, 0]);
    vi.advanceTimersByTime(3200);
    frames();
    expect(scrolled).toEqual([{ top: 800, behavior: 'instant' }]);
  });

  it('does the work once: the entry belongs to this load from then on', () => {
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    load();
    arrive('/fotografi/tbilisi/studio');
    go(-1, '/fotografi', [0, 0]);
    frames();
    scrolled.length = 0;

    go(+1, '/fotografi/tbilisi/studio', [0, 0]);
    go(-1, '/fotografi', [0, 300]); // the router knows it again
    frames();
    expect(scrolled).toEqual([]);
  });

  it('does not write on the entry it arrives at by back or forward', () => {
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    scrollY = 1200; // down the profile
    go(-1, '/fotografi', [0, 608]);
    expect(entries[0]['wpPlace']).toBe(608);
  });

  it('keeps out of a link to a part of the page', () => {
    scrollY = 608;
    follow('/fotografi/tbilisi/studio');
    load();
    arrive('/fotografi/tbilisi/studio');
    open -= 1;
    events.next(new NavigationStart(++id, '/fotografi#faq', 'popstate', entries[open] as never));
    const end = new NavigationEnd(id, '/fotografi#faq', '/fotografi#faq');
    events.next(end);
    events.next(new Scroll(end, null, 'faq'));
    frames();
    expect(scrolled).toEqual([]);
  });
});
