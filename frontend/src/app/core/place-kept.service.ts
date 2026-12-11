import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { DOCUMENT, Location, isPlatformBrowser } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, Scroll } from '@angular/router';

const KEY = 'wpPlace';
/** Which load of the app an entry was last shown in: the router's memory is good for that load only. */
const LOAD = 'wpLoad';
/** How long a page may take to grow tall enough (a list waiting for its answer) before we settle. */
const PATIENCE_MS = 3000;

/**
 * The place a page was left at, kept where a reload cannot lose it.
 *
 * The router puts a page back where it was on "back" and "forward", but it remembers the places
 * in memory, and a reload empties that: a visitor who opened a profile from a list, reloaded the
 * profile and went back (the profile's arrow or the browser's own) landed at the top of the list
 * (seen in the tests of 2026-12-11). So every entry of the tab's history also carries its place
 * (in its state, under `wpPlace`, beside PageBehind's note), written when a link leaves the
 * page, and a mark of the load it was last shown in (`wpLoad`).
 *
 * On an arrival by back or forward at an entry of THIS load the router is left to it. At an entry
 * from before a reload the kept place is used instead, and the router's answer is not trusted:
 * it files places under numbers that start again with every load, so after a reload it hands
 * back the place of some other page (here: the top). The kept place is taken once the page is
 * tall enough for it, since a list arrives before its cards do. The visitor's own wheel, finger
 * or key ends the wait: nobody is pulled back after they have moved.
 *
 * App starts this service, like PageBehind.
 */
@Injectable({ providedIn: 'root' })
export class PlaceKept {
  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const router = inject(Router);
    const location = inject(Location);
    const doc = inject(DOCUMENT);
    const win = doc.defaultView;
    if (!win) return;

    /** A page has been shown: only then is there a place to keep. */
    let shown = false;
    const load = Math.random().toString(36).slice(2);
    /** The place kept in an entry from before this load that back or forward is arriving at. */
    let kept: number | null = null;
    let stop: (() => void) | null = null;

    const settle = (top: number) => {
      stop?.();
      const started = win.performance.now();
      const taken = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
      let frame = 0;
      const end = () => {
        win.cancelAnimationFrame(frame);
        for (const t of taken) win.removeEventListener(t, end);
        stop = null;
      };
      const step = () => {
        const room = doc.documentElement.scrollHeight - win.innerHeight;
        const late = win.performance.now() - started > PATIENCE_MS;
        if (room >= top - 1 || late) {
          // 'instant': the page scrolls smoothly by its own rule, and this is not a movement to watch
          win.scrollTo({ top: Math.min(top, Math.max(0, room)), behavior: 'instant' });
          end();
          return;
        }
        frame = win.requestAnimationFrame(step);
      };
      for (const t of taken) win.addEventListener(t, end, { passive: true, once: true });
      stop = end;
      // a frame later: the router's own "to the top" for this arrival has run by then
      frame = win.requestAnimationFrame(step);
    };

    router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        stop?.();
        const state = location.getState() as Record<string, unknown> | null;
        kept = null;
        if (e.navigationTrigger === 'popstate') {
          // After the browser's back or forward the open entry is already the page arrived at.
          const top = state?.[KEY];
          if (state?.[LOAD] !== load && typeof top === 'number') kept = top;
        } else if (shown) {
          // Started by a link or by code, the page being left is still the open entry: note its
          // place there.
          const top = Math.round(win.scrollY);
          if (state?.[KEY] !== top) location.replaceState(location.path(true), '', { ...state, [KEY]: top });
        }
        shown = true;
        return;
      }
      if (e instanceof NavigationEnd) {
        const state = location.getState() as Record<string, unknown> | null;
        if (state?.[LOAD] !== load) location.replaceState(location.path(true), '', { ...state, [LOAD]: load });
        return;
      }
      // a #part of a page has its own place
      if (e instanceof Scroll && kept !== null && !e.anchor) settle(kept);
    });
  }
}
