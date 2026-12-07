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
 * An Instagram reel loads Instagram's frame at once, lazily (2026-12-03). Our button only ever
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
      [class.vp--measured]="ready()" [style.height.px]="ready() ? height() : null">
      @if (link().provider === 'instagram') {
        <!-- Instagram's own frame, loaded only when it nears the screen, hidden under our tile
             until Instagram says it drew the reel properly: then it shows the reel's picture, and
             its one press plays the reel here or, where Instagram allows no playing on other
             sites, opens it on Instagram -->
        <iframe [src]="frame()" [title]="title()" loading="lazy" scrolling="no" allow="encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin" (load)="frameLoaded()" [inert]="!ready()"
          [class.vp__hidden]="!ready()"></iframe>
        @if (!ready()) {
          <!-- drawn at once, by the server too: the reel is one press away while Instagram's frame
               loads, and stays so where Instagram refused this browser (the frame would show the
               browser's grey error page) or draws the reel wrongly (a landscape reel: its own bar
               over the video) -->
          <a class="vp__tile" [href]="link().url" target="_blank" rel="noopener nofollow ugc">
            <svg class="vp__glyph" viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.6" />
              <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6" />
              <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" />
            </svg>
            @if (failed()) {
              <span class="vp__note">{{ 'video.blocked' | translate }}</span>
            }
            <span class="vp__go">{{ 'video.open.instagram' | translate }}</span>
          </a>
        }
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
    @if (link().provider !== 'instagram' || ready()) {
      <a class="vp__out" [href]="link().url" target="_blank" rel="noopener nofollow ugc">{{ 'video.open.' + link().provider | translate }}</a>
    }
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

    // Instagram's frame until it has drawn the reel properly: loading, refused, or drawn wrongly
    .vp__hidden {
      opacity: 0;
      pointer-events: none;
    }

    .vp--instagram iframe {
      transition: opacity var(--dur-fast, 150ms) var(--ease-out, ease-out);
    }

    // over Instagram's frame, the same size, so nothing below it moves
    .vp__tile {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-3, 0.75rem);
      padding: var(--space-5, 1.5rem);
      background: var(--ink, #302b2d);
      color: var(--paper-white, #fff);
      text-align: center;
      text-decoration: none;
    }

    .vp__note {
      font-size: var(--fs-small, 0.875rem);
      opacity: 0.85;
    }

    .vp__go {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 var(--space-5, 1.5rem);
      border-radius: 999px;
      background: var(--paper-white, #fff);
      color: var(--ink, #302b2d);
      font-size: var(--fs-small, 0.875rem);
      font-weight: var(--fw-medium, 500);
      transition: transform var(--dur-fast, 150ms) var(--ease-out, ease-out);
    }

    .vp__tile:hover .vp__go,
    .vp__tile:focus-visible .vp__go {
      transform: scale(1.04);
    }

    .vp__tile:focus-visible {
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
      .vp--instagram iframe,
      .vp__go,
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
        if (message?.type === 'MEASURE') this.spoke();
        if (typeof h === 'number' && h >= 200 && h <= 2000) {
          this.height.set(Math.round(h));
          this.misdrawn.set(this.link().url.includes('/reel/') && h < frame.clientWidth * 0.75 + 180);
        }
      };
      window.addEventListener('message', onMessage);
      destroyRef.onDestroy(() => {
        window.removeEventListener('message', onMessage);
        clearTimeout(this.silence);
      });
    });
  }

  /**
   * Instagram's frame refused (2026-12-07, Beka's PC: the browser's grey "might be temporarily
   * down" page in the frame, while his laptop played the same reel). Instagram sometimes answers a
   * browser with its login page, which may not be framed, and blockers stop its frames too. We
   * can't see inside the frame, but a working one says its height within moments of loading; a
   * refused one never does.
   */
  private readonly silent = signal(false);

  /**
   * Instagram draws a landscape reel wrongly (2026-12-07, Saguramo Party House's reel): it sizes
   * the picture as landscape and the video as 4:5, so its "View more on Instagram" bar lands on the
   * video and stays there while it plays. It happens on Instagram's own embed page too, so nothing
   * we do to the frame helps. What it says of its height gives it away: a reel drawn properly is at
   * least about as tall as wide below its 54px header, ~208px of header and buttons around the
   * picture; a landscape one is ~0.56 of the width plus those. Only reels: a landscape photo post
   * is drawn fine.
   */
  private readonly misdrawn = signal(false);

  /** Instagram's frame can't show the video properly here: the tile says so. */
  protected readonly failed = computed(() => this.silent() || this.misdrawn());

  /** Instagram said it drew the reel properly: its frame comes out from under our tile. */
  protected readonly ready = computed(() => this.height() !== null && !this.misdrawn());
  private heard = false;
  private silence: ReturnType<typeof setTimeout> | undefined;

  protected frameLoaded(): void {
    clearTimeout(this.silence);
    if (this.heard) return;
    this.silence = setTimeout(() => this.silent.set(!this.heard), VideoPlayer.SILENCE_MS);
  }

  /** Instagram spoke after all (a slow connection): its frame comes back. */
  private spoke(): void {
    this.heard = true;
    clearTimeout(this.silence);
    this.silent.set(false);
  }

  /** How long a loaded Instagram frame may stay silent before it counts as refused. */
  static SILENCE_MS = 4000;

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
