import { Component, DestroyRef, ElementRef, Injectable, Injector, OnDestroy, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';

import { VideoLink } from '../../core/video-links';

/** Which video is playing, so that starting one stops the other: two sound tracks at once is a bug to whoever hears it. */
@Injectable({ providedIn: 'root' })
export class VideoStage {
  /** The canonical link of the video that is playing; null when none is. */
  readonly playing = signal<string | null>(null);
}

/**
 * One of a business's videos on its profile (2026-12-02). A YouTube video is only a picture and a
 * play button until it is pressed: YouTube's frame, with all it loads, arrives on the press, so a
 * profile with six videos opens as fast as one with none.
 * An Instagram reel shows Instagram's frame at once, lazily (2026-12-03). Our button only ever
 * loaded that frame: a black tile (Instagram gives no picture without an app key), then a second
 * press inside the frame. And Instagram decides per reel whether other sites may play it at all:
 * many reels come with only a picture and "Watch on Instagram", so that second press went to
 * Instagram (Beka, on Kvarteti Unisoni's reel). Now one press does what Instagram allows.
 * Under it, always, a plain link to the video where it lives: if the frame can't play it (the
 * owner deleted it or closed it since), the visitor still has somewhere to go.
 */
@Component({
  selector: 'app-video-player',
  imports: [TranslatePipe],
  template: `
    <div class="vp" [class.vp--tall]="link().vertical" [class.vp--instagram]="link().provider === 'instagram'"
      [class.vp--measured]="height() !== null" [style.height.px]="height()">
      @if (link().provider === 'instagram') {
        <!-- Instagram's own frame at once, loaded only when it nears the screen: it shows the
             reel's picture, and its one press plays the reel here or, where Instagram allows
             no playing on other sites, opens it on Instagram -->
        <iframe [src]="frame()" [title]="title()" loading="lazy" scrolling="no" allow="encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      } @else if (playing()) {
        <iframe [src]="frame()" [title]="title()" tabindex="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      } @else {
        <button type="button" class="vp__start" (click)="play()"
          [attr.aria-label]="('video.play' | translate) + ': ' + title()">
          @if (!noPicture() && link().poster; as poster) {
            <img [src]="poster" alt="" loading="lazy" decoding="async" (load)="pictureLoaded($event)" (error)="noPicture.set(true)" />
          }
          <span class="vp__play" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.2v13.6L19 12z" fill="currentColor" /></svg>
          </span>
          <span class="vp__where">{{ 'video.on.' + link().provider | translate }}</span>
        </button>
      }
    </div>
    <a class="vp__out" [href]="link().url" target="_blank" rel="noopener nofollow ugc">{{ 'video.open.' + link().provider | translate }}</a>
  `,
  styles: `
    :host {
      display: block;
    }

    .vp {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--radius-md, 8px);
      overflow: hidden;
      background: var(--ink, #302b2d);
    }

    // taller than wide: a Short, a reel
    .vp--tall {
      aspect-ratio: 9 / 16;
    }

    // Instagram's frame brings its own header and caption around the video
    .vp--instagram {
      aspect-ratio: 4 / 7;
    }

    .vp--instagram iframe {
      background: var(--paper-white, #fff);
    }

    // Instagram said how tall its post is: exactly that, no scrollbar inside the frame
    .vp--measured {
      aspect-ratio: auto;
    }

    iframe,
    .vp__start {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
    }

    .vp__start {
      display: grid;
      place-items: center;
      padding: 0;
      background: var(--ink, #302b2d);
      color: var(--paper-white, #fff);
      cursor: pointer;
    }

    .vp__start img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.86;
      transition: opacity var(--dur-fast, 150ms) var(--ease-out, ease-out);
    }

    .vp__play {
      position: relative;
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: var(--paper-white, #fff);
      color: var(--ink, #302b2d);
      box-shadow: 0 6px 20px rgb(34 30 32 / 0.28);
      transition: transform var(--dur-fast, 150ms) var(--ease-out, ease-out);
    }

    .vp__where {
      position: absolute;
      left: var(--space-3, 0.75rem);
      bottom: var(--space-3, 0.75rem);
      font-size: var(--fs-caption, 0.8125rem);
      font-weight: var(--fw-medium, 500);
      text-shadow: 0 1px 6px rgb(34 30 32 / 0.6);
    }

    .vp__start:hover img,
    .vp__start:focus-visible img {
      opacity: 1;
    }

    .vp__start:hover .vp__play,
    .vp__start:focus-visible .vp__play {
      transform: scale(1.06);
    }

    .vp__start:focus-visible {
      outline: 3px solid var(--paper-white, #fff);
      outline-offset: -6px;
    }

    .vp__out {
      display: inline-block;
      margin-top: var(--space-2, 0.5rem);
      font-size: var(--fs-caption, 0.8125rem);
      color: var(--color-text-secondary, #585454);
      text-underline-offset: 3px;
    }

    .vp__out:hover {
      color: var(--ink, #302b2d);
    }

    // on a touch screen the link is as tall as a thumb needs
    @media (pointer: coarse) {
      .vp__out {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        margin-top: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .vp__play,
      .vp__start img {
        transition: none;
      }
    }
  `,
})
export class VideoPlayer implements OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly stage = inject(VideoStage);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  readonly link = input.required<VideoLink>();
  /** What the video is, for a screen reader and the frame: "<business> – ვიდეო 2". */
  readonly title = input.required<string>();

  /** This one is playing: pressing play on another puts this one back to its picture, which stops it. */
  protected readonly playing = computed(() => this.stage.playing() === this.link().url);
  /** Trusted because it is built from an id on the player's own host (core/video-links.ts), never typed. */
  protected readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.link().embedUrl));

  /** YouTube has no picture for this video (it is gone, or private): the tile stays plain instead of showing a broken one. */
  protected readonly noPicture = signal(false);

  /** How tall Instagram says its post is, in px; null until it says (and for YouTube). */
  protected readonly height = signal<number | null>(null);

  constructor() {
    // the picture may have arrived before the page woke up, so its load event was missed
    afterNextRender(() => {
      const img = this.host.nativeElement.querySelector('img') as HTMLImageElement | null;
      if (img?.complete) this.judge(img);
    });

    // Instagram's frame posts {"type":"MEASURE","details":{"height":589}} to the page, which is
    // how its own embed script sizes it. Only this player's frame, from Instagram, is heard.
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const onMessage = (event: MessageEvent) => {
        if (event.origin !== 'https://www.instagram.com') return;
        const frame = this.host.nativeElement.querySelector('iframe') as HTMLIFrameElement | null;
        if (!frame || event.source !== frame.contentWindow) return;
        let data: unknown = event.data;
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data);
          } catch {
            return;
          }
        }
        const message = data as { type?: unknown; details?: { height?: unknown } } | null;
        const h = message?.type === 'MEASURE' ? message.details?.height : undefined;
        if (typeof h === 'number' && h >= 200 && h <= 2000) this.height.set(Math.round(h));
      };
      window.addEventListener('message', onMessage);
      destroyRef.onDestroy(() => window.removeEventListener('message', onMessage));
    });
  }

  protected pictureLoaded(event: Event): void {
    this.judge(event.target as HTMLImageElement);
  }

  /** For a video it no longer has, YouTube still answers with a picture: a grey stand-in 120px wide. A real one is 480. */
  private judge(img: HTMLImageElement): void {
    if (img.naturalWidth <= 120) this.noPicture.set(true);
  }

  protected play(): void {
    this.stage.playing.set(this.link().url);
    // the button that had the focus is gone: hand it to the player, not to the top of the page
    afterNextRender(() => (this.host.nativeElement.querySelector('iframe') as HTMLElement | null)?.focus(), { injector: this.injector });
  }

  ngOnDestroy(): void {
    // leaving the page: the next profile must not open with "this video is playing"
    if (this.stage.playing() === this.link().url) this.stage.playing.set(null);
  }
}
