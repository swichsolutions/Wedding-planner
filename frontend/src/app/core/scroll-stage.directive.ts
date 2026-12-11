import { DestroyRef, Directive, ElementRef, afterNextRender, inject, output } from '@angular/core';

/**
 * The landing page's opening stage (hero → "where do I start?"): on the first scroll the
 * hero photo fades into the second section's photo and the hero's words give way to the
 * second section's, around a box that stays. The SCSS does all of that with plain
 * transitions; this directive only says which state is on:
 *
 * - `is-run` on the host once the page has been scrolled a little (off again at the very top,
 *   with hysteresis so it cannot flicker), and the `ran` output with the same value.
 * - `is-staged` on the host while the window is wide and tall enough for the pinned version,
 *   and `is-ready` a frame later, which is when the SCSS turns its transitions on. The
 *   pinned layout itself comes from a media query with the same sizes in home.scss, so the
 *   server's HTML is drawn pinned before this code runs; `is-staged` is for scripts that
 *   ask (the header, the hero's scroll arrow). Below that size, and without JS, the host
 *   stays two ordinary blocks.
 *
 * Inside the host, mark what belongs to each state with `data-stage="rest"` / `"run"`. When
 * keyboard focus lands on something of the state that is not showing, the page scrolls to
 * the state that shows it, so focus is never on an invisible control.
 *
 * Browser-only, after hydration. Reduced motion needs nothing special: the states still
 * switch, the global reduced-motion rule makes the transitions instant.
 *
 * The pinned version rests on `position: sticky`, and a browser can be unable to hold it:
 * anything between the pinned screen and the window that clips or scrolls its overflow
 * (a rule added by a browser extension to <html> and <body> is enough) takes the screen
 * with the page, and the empty runway under it shows (seen on a visitor's computer,
 * 2026-12-10). So the directive checks: the page's ancestors once at the start, and the
 * pinned screen's real position once, at the first scroll. Where it does not hold,
 * `no-pin` goes on <html>, the SCSS leaves the stage out and the host stays two ordinary
 * blocks, as on a small window.
 */
@Directive({ selector: '[appScrollStage]' })
export class ScrollStage {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  /** True once the stage has run (the first scroll), false again at the top of the page. */
  readonly ran = output<boolean>();

  constructor() {
    afterNextRender(() => {
      const host = this.el.nativeElement;
      // the pinned version needs room for the heading, the card and the step pills
      // (the same query as home.scss's staged rules: change both together)
      const roomy = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');

      const TRIGGER_DOWN = 16; // px scrolled: run
      const TRIGGER_UP = 4; // px scrolled: back to rest (hysteresis, no flicker)
      const RUN_AT = 24; // where to scroll to show the run state (past TRIGGER_DOWN)

      const root = document.documentElement;
      // the screen the SCSS pins: the host's first element
      const screen = host.firstElementChild as HTMLElement | null;

      let run: boolean | null = null;
      const set = (next: boolean) => {
        if (next === run) return;
        run = next;
        host.classList.toggle('is-run', next);
        this.ran.emit(next);
      };

      /** Staged or not: by the window's size, and only where the browser can hold the pinned
       * screen (see `no-pin` above). `is-ready` follows a frame later and is what switches
       * the transitions on: laying the stage out (at page load, or when a window grows past
       * the breakpoint) must not itself be animated. */
      let readyFrame = 0;
      const sync = () => {
        cancelAnimationFrame(readyFrame);
        host.classList.remove('is-ready');
        const staged = roomy.matches && !root.classList.contains('no-pin');
        host.classList.toggle('is-staged', staged);
        if (!staged) return;
        readyFrame = requestAnimationFrame(() => {
          readyFrame = requestAnimationFrame(() => host.classList.add('is-ready'));
        });
      };

      /** Something between the pinned screen and the window scrolls or clips its overflow
       * (`clip` itself is harmless): sticky then holds to that box, which never scrolls, and
       * the screen leaves with the page. <body> counts only when <html> has an overflow of
       * its own; otherwise the body's is the window's, as CSS has it. */
      const trapped = (): boolean => {
        const own = (el: Element) => {
          const cs = getComputedStyle(el);
          return [cs.overflowX, cs.overflowY].some((v) => v !== 'visible' && v !== 'clip');
        };
        for (let el = screen?.parentElement; el && el !== root; el = el.parentElement) {
          if (own(el) && (el !== document.body || own(root))) return true;
        }
        return false;
      };

      /** The real test, once: a little into the pinned stretch the screen must still be at
       * the top of the window. If it has gone up with the page, nothing is holding it. */
      let pinProven = false;
      const provePin = () => {
        if (pinProven || !screen || !host.classList.contains('is-staged')) return;
        const y = window.scrollY;
        const hold = host.offsetHeight - window.innerHeight;
        if (y < 8 || y > hold - 8) return;
        pinProven = true;
        if (screen.getBoundingClientRect().top < -4) {
          root.classList.add('no-pin');
          sync();
        }
      };

      const onScroll = () => {
        const y = window.scrollY;
        if (y > TRIGGER_DOWN) set(true);
        else if (y < TRIGGER_UP) set(false);
        provePin();
      };

      /** Focus on a control of the hidden state: bring that state on (pinned version only;
       * stacked, everything is visible and the browser scrolls to the focus itself). */
      const onFocusIn = (e: FocusEvent) => {
        if (!host.classList.contains('is-staged')) return;
        const state = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-stage]')?.dataset['stage'];
        if (state === 'run' && !run) window.scrollTo({ top: RUN_AT });
        // from anywhere on the page (a screen reader's links list, Shift+Tab from far below)
        else if (state === 'rest' && run) window.scrollTo({ top: 0 });
      };

      if (trapped()) root.classList.add('no-pin');
      sync();
      // a page opened mid-scroll (refresh, back button) starts in the run state
      set(window.scrollY > TRIGGER_DOWN);
      provePin();

      window.addEventListener('scroll', onScroll, { passive: true });
      roomy.addEventListener('change', sync);
      host.addEventListener('focusin', onFocusIn);
      this.destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        roomy.removeEventListener('change', sync);
        host.removeEventListener('focusin', onFocusIn);
        cancelAnimationFrame(readyFrame);
      });
    });
  }
}
