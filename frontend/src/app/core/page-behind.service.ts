import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Location, isPlatformBrowser } from '@angular/common';
import { Navigation, NavigationEnd, Router } from '@angular/router';

/** What an entry of the tab's history knows about the page behind it. */
interface Behind {
  /** That page's address; null when no page of this site is behind. */
  url: string | null;
  /** How many entries back it is: a link inside a page (#reviews) adds an entry of the same page. */
  steps: number;
}

const KEY = 'wpBehind';
const NOTHING: Behind = { url: null, steps: 0 };

/** Steps of an account, not places: "back" must not lead into a form that was just sent. */
const ACCOUNT_STEP =
  /^\/(?:login|register|signup|kodi|join|partner|forgot-password|reset-password|confirm-email|planning\/start)(?:[/?#]|$)/;

const pathOf = (url: string): string => url.split(/[?#]/)[0];

function read(state: unknown): Behind | null {
  const kept = (state as Record<string, unknown> | null)?.[KEY] as Partial<Behind> | undefined;
  if (!kept || typeof kept.steps !== 'number') return null;
  return { url: typeof kept.url === 'string' ? kept.url : null, steps: kept.steps };
}

/**
 * Whether "back" leads to another page of this site, for a page's own back arrow (the profile's,
 * 2026-12-11: its arrow was a link to the category's city page, and Beka, who had come from a
 * list, expected to return to that list).
 *
 * The browser does not say what is behind the open page, so every entry of the tab's history
 * carries a note of it (in its state, under `wpBehind`), written when the entry is made: the
 * address of the page the visitor came from, or nothing for the first page of a visit (opened
 * from a search result, a shared link, a typed address). The router keeps an entry's state across
 * back, forward and reload, so the note is right however the visitor returns to the entry.
 * Whatever is not certain reads as "nothing behind": the page then shows its ordinary link.
 *
 * App starts this service, so that it sees the first page of the visit: started later, by the
 * page that asks, it takes that page for the first one.
 */
@Injectable({ providedIn: 'root' })
export class PageBehind {
  private readonly location = inject(Location);
  private readonly behind = signal<Behind>(NOTHING);

  /** A page of this site is behind the open one, and it is a place worth returning to. */
  readonly canReturn = computed(() => {
    const { url } = this.behind();
    return !!url && !ACCOUNT_STEP.test(url);
  });

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const router = inject(Router);
    /** The page shown before the navigation that is ending; null until the first one ends. */
    let shown: string | null = null;
    router.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const url = e.urlAfterRedirects;
      const state = this.location.getState();
      let behind = read(state);
      if (!behind) {
        behind = this.noteFor(url, shown, router.currentNavigation());
        this.location.replaceState(this.location.path(true), '', { ...(state as object | null), [KEY]: behind });
      }
      shown = url;
      this.behind.set(behind);
    });
  }

  /** Return to that page: the list as it was left, its filters and the place in it included. */
  back(): void {
    this.location.historyGo(-Math.max(1, this.behind().steps));
  }

  /** The note for an entry that has none yet: one the router has just made or replaced. */
  private noteFor(url: string, shown: string | null, navigation: Navigation | null): Behind {
    // The first page of this load, or an entry the browser made by itself: nothing is known.
    if (shown === null || navigation?.trigger !== 'imperative') return NOTHING;
    const here = this.behind();
    // The entry was replaced, not added: what was behind it still is.
    if (navigation.extras.replaceUrl || url === shown) return here;
    // Another entry of the same page (#reviews, a filter): the page behind is one step further.
    if (pathOf(url) === pathOf(shown)) return here.url ? { url: here.url, steps: here.steps + 1 } : NOTHING;
    return { url: shown, steps: 1 };
  }
}
