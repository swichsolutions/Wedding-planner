import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { VideoLink, parseVideoLink } from '../../core/video-links';
import { VideoPlayer, VideoStage } from './video-player';

@Component({
  imports: [VideoPlayer],
  template: `
    @for (v of videos; track v.url; let i = $index) {
      <app-video-player [link]="v" [title]="'Studio – video ' + (i + 1)" />
    }
  `,
})
class Host {
  videos: VideoLink[] = [parseVideoLink('https://youtu.be/aqz-KE-bpKQ')!, parseVideoLink('https://www.instagram.com/reel/Cabc123_-x/')!];
}

// No translations are loaded, so the player shows the text keys.
describe('VideoPlayer', () => {
  let fixture: ComponentFixture<Host>;
  const el = () => fixture.nativeElement as HTMLElement;
  const players = () => [...el().querySelectorAll('app-video-player')];

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [Host], providers: [provideTranslateService()] });
    TestBed.inject(VideoStage).playing.set(null);
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('loads no YouTube frame until play is pressed: only a button, with YouTube\'s still picture', () => {
    expect(players()[0].querySelector('iframe')).toBeNull();
    expect(players()[0].querySelector('img')?.getAttribute('src')).toBe('https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg');
    expect(players()[0].querySelector('button')?.getAttribute('aria-label')).toBe('video.play: Studio – video 1');
  });

  it('loads an Instagram reel\'s own frame at once, lazily, hidden under our link to Instagram until it speaks', () => {
    const frame = players()[1].querySelector('iframe')!;
    expect(frame.getAttribute('src')).toBe('https://www.instagram.com/reel/Cabc123_-x/embed/');
    expect(frame.getAttribute('loading')).toBe('lazy');
    expect(frame.getAttribute('title')).toBe('Studio – video 2');
    expect(frame.classList).toContain('vp__hidden');
    expect(frame.inert).toBe(true);
    expect(players()[1].querySelector('button')).toBeNull();
    // the way out is there from the first moment, and says nothing is wrong yet
    const tile = players()[1].querySelector('a.vp__tile') as HTMLAnchorElement;
    expect(tile.getAttribute('href')).toBe('https://www.instagram.com/reel/Cabc123_-x/');
    expect(tile.target).toBe('_blank');
    expect(tile.textContent).toContain('video.open.instagram');
    expect(tile.textContent).not.toContain('video.blocked');
    expect(players()[1].querySelector('a.vp__out')).toBeNull();
  });

  describe('an Instagram frame that never speaks', () => {
    beforeEach(() => {
      VideoPlayer.SILENCE_MS = 30;
    });
    afterEach(() => {
      VideoPlayer.SILENCE_MS = 4000;
    });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

    it('stays under the link to the reel on Instagram, which now says the video can\'t play here', async () => {
      players()[1].querySelector('iframe')!.dispatchEvent(new Event('load'));
      await wait(60);
      await fixture.whenStable();
      const tile = players()[1].querySelector('a.vp__tile') as HTMLAnchorElement;
      expect(tile.getAttribute('href')).toBe('https://www.instagram.com/reel/Cabc123_-x/');
      expect(tile.target).toBe('_blank');
      expect(tile.textContent).toContain('video.blocked');
      expect(players()[1].querySelector('a.vp__out')).toBeNull();
    });

    it('is left alone when Instagram says its height, even late', async () => {
      const frame = players()[1].querySelector('iframe')!;
      frame.dispatchEvent(new Event('load'));
      await wait(60);
      await fixture.whenStable();
      expect(players()[1].querySelector('a.vp__tile')).not.toBeNull();
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.instagram.com',
        source: frame.contentWindow,
        data: JSON.stringify({ type: 'MEASURE', details: { height: 600 } }),
      }));
      await fixture.whenStable();
      expect(players()[1].querySelector('a.vp__tile')).toBeNull();
      expect(players()[1].querySelector('iframe')!.classList).not.toContain('vp__hidden');
      expect(players()[1].querySelector('a.vp__out')).not.toBeNull();
    });
  });

  describe('a reel Instagram draws wrongly (a landscape reel: its bar over the video)', () => {
    const measure = (frame: HTMLIFrameElement, height: number) =>
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.instagram.com',
        source: frame.contentWindow,
        data: JSON.stringify({ type: 'MEASURE', details: { height } }),
      }));

    it('gets the tile when Instagram says it is landscape-short, and not when it is a proper reel', async () => {
      const frame = players()[1].querySelector('iframe')!;
      Object.defineProperty(frame, 'clientWidth', { value: 320 });
      measure(frame, 388); // Saguramo's landscape reel at 320px
      await fixture.whenStable();
      expect(players()[1].querySelector('a.vp__tile')?.textContent).toContain('video.blocked');
      expect(players()[1].querySelector('iframe')!.inert).toBe(true);
      measure(frame, 608); // Unisoni's reel at 320px
      await fixture.whenStable();
      expect(players()[1].querySelector('a.vp__tile')).toBeNull();
    });
  });

  it('pressing play puts the player\'s own frame in place of the button', async () => {
    (players()[0].querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    const frame = players()[0].querySelector('iframe')!;
    expect(frame.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&rel=0');
    expect(frame.getAttribute('title')).toBe('Studio – video 1');
    expect(players()[0].querySelector('button')).toBeNull();
  });

  it('starting a second YouTube video stops the first: one plays at a time', async () => {
    fixture.componentInstance.videos = [
      parseVideoLink('https://youtu.be/aqz-KE-bpKQ')!,
      parseVideoLink('https://youtu.be/dQw4w9WgXcQ')!,
    ];
    fixture.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    (players()[0].querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    (players()[1].querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el().querySelectorAll('iframe').length).toBe(1);
    expect(players()[1].querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0');
    expect(players()[0].querySelector('button')).not.toBeNull();
  });

  it('always offers the video where it lives, in a new tab, whether or not the frame works', () => {
    // Instagram's: the tile's, until its frame shows
    const out = players().map((p) => p.querySelector('a.vp__out, a.vp__tile') as HTMLAnchorElement);
    expect(out.map((a) => a.getAttribute('href'))).toEqual(['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://www.instagram.com/reel/Cabc123_-x/']);
    expect(out[0].target).toBe('_blank');
    expect(out[0].rel).toContain('noopener');
    expect(out[0].textContent).toContain('video.open.youtube');
  });

  it('forgets what was playing when its page goes away', async () => {
    (players()[0].querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.destroy();
    expect(TestBed.inject(VideoStage).playing()).toBeNull();
  });
});
