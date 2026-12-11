import { Component } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { PageBehind } from './page-behind.service';

@Component({ template: '' })
class Page {}

// A page's own back arrow (the profile's, 2026-12-11) goes back only when a page of this site
// is behind it in the tab's history; otherwise the page keeps its ordinary link.
describe('PageBehind: is a page of this site behind the open one?', () => {
  let router: Router;
  let location: Location;
  let behind: PageBehind;

  /** The next navigation's end, whoever starts it (the back button's comes a moment later). */
  const arrival = (): Promise<unknown> =>
    firstValueFrom(router.events.pipe(filter((e) => e instanceof NavigationEnd)));

  async function press(steps: () => void): Promise<void> {
    const arrived = arrival();
    steps();
    await arrived;
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Page }])],
    });
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
    behind = TestBed.inject(PageBehind);
    // a test has no running app to listen to the browser's back and forward: ask for it
    router.setUpLocationChangeListener();
    // the page the visit starts on: from a search result, a shared link, a typed address
    await router.navigateByUrl('/fotografi/tbilisi/studio');
  });

  it('has nothing behind the first page of a visit', () => {
    expect(behind.canReturn()).toBe(false);
  });

  it('knows the list a profile was opened from, and goes back to it', async () => {
    await router.navigateByUrl('/fotografi?styles=modern');
    await router.navigateByUrl('/fotografi/tbilisi/other-studio');
    expect(behind.canReturn()).toBe(true);

    await press(() => behind.back());
    expect(router.url).toBe('/fotografi?styles=modern');
  });

  it('keeps the answer of each page through the browser’s own back and forward', async () => {
    await router.navigateByUrl('/vendors');
    expect(behind.canReturn()).toBe(true);

    await press(() => location.back());
    expect(router.url).toBe('/fotografi/tbilisi/studio');
    expect(behind.canReturn()).toBe(false); // the first page again: nothing of ours behind it

    await press(() => location.forward());
    expect(router.url).toBe('/vendors');
    expect(behind.canReturn()).toBe(true);
  });

  it('steps over the same page’s own entries (the link to its reviews)', async () => {
    await router.navigateByUrl('/vendors');
    await router.navigateByUrl('/fotografi/tbilisi/other-studio');
    await router.navigateByUrl('/fotografi/tbilisi/other-studio#reviews');
    expect(behind.canReturn()).toBe(true);

    await press(() => behind.back());
    expect(router.url).toBe('/vendors');
  });

  it('does not count a page that replaced another as a step', async () => {
    // (a profile whose city changed sends its old address on to the new one)
    await router.navigateByUrl('/fotografi/batumi/studio', { replaceUrl: true });
    expect(behind.canReturn()).toBe(false);

    await router.navigateByUrl('/vendors');
    await router.navigateByUrl('/fotografi/tbilisi/moved', { replaceUrl: true });
    expect(behind.canReturn()).toBe(true); // /vendors was replaced; the first page is still behind
    await press(() => behind.back());
    expect(router.url).toBe('/fotografi/batumi/studio');
  });

  it('does not offer to go back into a step of an account', async () => {
    for (const step of ['/signup', '/login?returnUrl=%2Ffotografi%2Ftbilisi%2Fstudio', '/planning/start']) {
      await router.navigateByUrl(step);
      await router.navigateByUrl('/fotografi/tbilisi/studio');
      expect(behind.canReturn(), step).toBe(false);
    }
    // a page whose address only begins like one of them is a place like any other
    await router.navigateByUrl('/planning');
    await router.navigateByUrl('/fotografi/tbilisi/other-studio');
    expect(behind.canReturn()).toBe(true);
  });
});
