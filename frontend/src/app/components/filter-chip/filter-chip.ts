import {
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** One row of a filter chip's list. */
export interface ChipOption {
  value: string;
  label: string;
  /** What the chip itself says once this row is chosen, where the row's own text is too long for it. */
  short?: string;
}

/** The list keeps this far from the window's edges. */
const EDGE = 12;
/** The list is never lower than this; where the window has less room under the chip, the page moves up. */
const MIN_ROOM = 240;

/**
 * One filter as a chip: it says the filter's name, or the value chosen, and opens a list to
 * choose from (2026-12-10; the catalog's filters were the browser's own grey dropdowns in a box).
 *
 * Two controls lie over the same drawn chip, and CSS shows one of them:
 * - with a mouse, a button that opens our own list (arrows, Enter, Escape and Home/End work,
 *   the keyboard stays on the button: the "select-only combobox" of the ARIA guide);
 * - under a finger (`pointer: coarse`), a real `<select>` nobody sees, so the phone opens its own
 *   list, which is easier to use there than anything we would draw.
 * The chip's drawing is hidden from screen readers; each control carries the name itself.
 *
 * The first row of the list is always "none" (`anyLabel`, value ''). `picked` gives the new
 * value; the chip keeps no state of its own, the page hands the value back through `value`.
 */
@Component({
  selector: 'app-filter-chip',
  host: {
    class: 'fchip',
    '[class.is-used]': '!!chosen()',
    '[class.is-open]': 'open()',
    '[class.fchip--end]': "align() === 'end'",
    '(focusout)': 'onFocusOut($event)',
  },
  template: `
    <button #button type="button" class="fchip__btn" role="combobox" aria-haspopup="listbox"
      [attr.aria-label]="spoken()" [attr.aria-expanded]="open()" [attr.aria-controls]="open() ? listId() : null"
      [attr.aria-activedescendant]="open() ? optionId(active()) : null"
      (click)="toggle()" (keydown)="onKey($event)" (keyup)="onKeyUp($event)"></button>

    <select class="fchip__native" [attr.aria-label]="label()" (change)="pickNative($event)">
      @for (o of rows(); track o.value) {
        <option [value]="o.value" [selected]="o.value === current()">{{ o.label }}</option>
      }
    </select>

    <span class="fchip__face" aria-hidden="true">
      <ng-content />
      <span class="fchip__text">{{ text() }}</span>
      <svg class="fchip__chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>

    @if (open()) {
      <!-- a press on the list must not take the keyboard off the button: the list would close
           before the click arrives -->
      <ul #list class="fchip__list" role="listbox" [id]="listId()" [attr.aria-label]="label()"
        (mousedown)="$event.preventDefault()">
        @for (o of rows(); track o.value; let i = $index) {
          <li class="fchip__opt" role="option" [id]="optionId(i)" [class.is-active]="i === active()"
            [attr.aria-selected]="o.value === current()" (mousemove)="hover(i, $event)" (click)="pick(o.value)">
            <span>{{ o.label }}</span>
            @if (o.value === current()) {
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    // Height and text size can be set from outside (--fchip-h, --fchip-fs), so a row that mixes
    // these chips with plain buttons keeps one height.
    :host {
      position: relative;
      flex: none;
      display: inline-flex;
    }

    .fchip__face {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: var(--fchip-h, 40px);
      padding: 0 var(--space-3) 0 var(--space-4);
      border: 1px solid var(--paper-line-strong);
      border-radius: var(--radius-pill);
      background: #fff;
      color: var(--ink);
      font-size: var(--fchip-fs, var(--fs-small));
      line-height: 1.2;
      white-space: nowrap;
      pointer-events: none; // a drawing only: the control over it takes every press
      transition:
        scale var(--dur-spring) var(--ease-press),
        border-color var(--dur-fast) var(--ease-out),
        box-shadow var(--dur-fast) var(--ease-out);
    }

    // Something drawn comes before the words (the order chip's arrows): it already says "this
    // opens", so the small arrow at the end is left out and the chip stays short enough to
    // share a phone's row with the filters' button.
    .fchip__face:has(> :first-child:not(.fchip__text)) {
      padding-inline: var(--space-3);

      .fchip__chev {
        display: none;
      }
    }

    .fchip__chev {
      flex: none;
      color: var(--ink-700);
      transition: rotate var(--dur-base) var(--ease-out);
    }

    :host(.is-used) .fchip__face {
      border-color: var(--ink);
      font-weight: var(--fw-medium);
    }

    :host(.is-open) .fchip__face {
      border-color: var(--ink);
    }

    :host(.is-open) .fchip__chev {
      rotate: 180deg;
    }

    // The two controls: each covers the whole chip, its edge included. They need a layer of
    // their own: the drawing shrinks while pressed, and anything that is being transformed
    // comes out on top of what merely lies over it, so the press would end on the drawing
    // and never become a click.
    .fchip__btn,
    .fchip__native {
      position: absolute;
      z-index: 1;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-pill);
      background: none;
      cursor: pointer;
    }

    .fchip__native {
      display: none;
      appearance: none;
      opacity: 0;
      font-size: 16px; // a smaller one makes an iPhone zoom in when the list opens
    }

    .fchip__btn:focus-visible {
      outline: none;
    }

    .fchip__btn:focus-visible ~ .fchip__face,
    .fchip__native:focus-visible ~ .fchip__face {
      box-shadow: var(--ring);
    }

    // the same press as every button (the press mixin in styles/_motion.scss), written
    // out because here one element is pressed and another is drawn
    .fchip__btn:active ~ .fchip__face {
      scale: var(--press-scale);
      transition-duration: var(--dur-press);
      transition-timing-function: var(--ease-out);
    }

    @media (hover: hover) {
      .fchip__btn:hover ~ .fchip__face {
        border-color: var(--ink);
      }
    }

    @media (pointer: coarse) {
      .fchip__btn {
        display: none;
      }

      .fchip__native {
        display: block;
      }

      .fchip__face {
        min-height: var(--fchip-h, 44px);
        font-size: var(--fchip-fs, var(--fs-ui));
      }
    }

    // ------------------------------------------------------------ the list
    .fchip__list {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      z-index: var(--z-dropdown);
      box-sizing: border-box;
      min-width: max(100%, 13.5rem);
      max-width: calc(100vw - 1.5rem);
      // --fchip-room: what the window has under the chip, measured as the list opens
      max-height: min(22.5rem, var(--fchip-room, 22.5rem));
      margin: 0;
      padding: 6px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scroll-margin-bottom: var(--space-4);
      list-style: none;
      border: 1px solid var(--paper-line);
      border-radius: var(--radius-xl);
      background: #fff;
      box-shadow: var(--shadow-md);
      // no scaling here: the list is measured while this runs
      animation: fchip-in var(--dur-fast) var(--ease-out);
    }

    :host(.fchip--end) .fchip__list {
      right: 0;
      left: auto;
    }

    @keyframes fchip-in {
      from {
        opacity: 0;
        transform: translateY(-6px);
      }
    }

    .fchip__opt {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-5);
      min-height: 40px;
      padding: 0 var(--space-3);
      border-radius: var(--radius-lg);
      color: var(--ink);
      font-size: var(--fs-small);
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;

      &.is-active {
        background: var(--paper-deep);
      }

      &[aria-selected='true'] {
        font-weight: var(--fw-medium);
      }

      svg {
        flex: none;
      }
    }
  `,
})
export class FilterChip {
  /** A short Latin word, unique on the page: it names the list's ids. */
  readonly name = input.required<string>();
  /** The filter's name: the chip says it while nothing is chosen. */
  readonly label = input.required<string>();
  /** The list's first row: "any", which takes the filter off. */
  readonly anyLabel = input.required<string>();
  readonly options = input.required<ChipOption[]>();
  readonly value = input<string | null | undefined>('');
  /** The chip keeps the filter's name before the value chosen („სტუმრები: 100–200"), for values
   * that say nothing alone. */
  readonly prefixed = input(false);
  /** Which edge of the chip the list starts from: 'end' for a chip at the row's right end. */
  readonly align = input<'start' | 'end'>('start');
  readonly picked = output<string>();

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');

  protected readonly open = signal(false);
  /** The row the keyboard or the mouse is on. */
  protected readonly active = signal(0);
  /** Where the mouse last was over the list, to tell a mouse that moved from rows that moved
   * under it. Null: not known yet (the list has just opened). */
  private mouseAt: string | null = null;

  protected readonly current = computed(() => this.value() ?? '');
  protected readonly rows = computed<ChipOption[]>(() => [{ value: '', label: this.anyLabel() }, ...this.options()]);
  /** The row in use; null for "any", and for a value the list does not have. */
  protected readonly chosen = computed(() => this.options().find((o) => o.value === this.current()) ?? null);
  protected readonly text = computed(() => {
    const chosen = this.chosen();
    if (!chosen) return this.label();
    const own = chosen.short ?? chosen.label;
    return this.prefixed() ? `${this.label()}: ${own}` : own;
  });
  /** What a screen reader hears on the button: the filter and its value. */
  protected readonly spoken = computed(() => `${this.label()}: ${this.chosen()?.label ?? this.anyLabel()}`);
  protected readonly listId = computed(() => `fchip-${this.name()}-list`);

  constructor() {
    // A press anywhere else closes the list.
    effect((onCleanup) => {
      if (!this.open()) return;
      const away = (event: Event): void => {
        if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
      };
      this.doc.addEventListener('pointerdown', away, true);
      onCleanup(() => this.doc.removeEventListener('pointerdown', away, true));
    });
  }

  protected optionId(index: number): string {
    return `fchip-${this.name()}-${index}`;
  }

  protected toggle(): void {
    if (this.open()) this.open.set(false);
    else this.show();
  }

  protected pick(value: string): void {
    this.open.set(false);
    if (value !== this.current()) this.picked.emit(value);
  }

  /**
   * The mouse takes the highlight only by moving. A mouse lying still gets rows under it when
   * the list opens or the page makes room for it, and must not pull the highlight from the row
   * the keyboard is on: Enter would then choose a row nobody pointed at.
   */
  protected hover(index: number, event: MouseEvent): void {
    const at = `${event.screenX},${event.screenY}`;
    const was = this.mouseAt;
    this.mouseAt = at;
    // the first sighting only says where the mouse is: the list may have opened under it
    if (was === null || was === at) return;
    if (index !== this.active()) this.active.set(index);
  }

  protected pickNative(event: Event): void {
    this.picked.emit((event.target as HTMLSelectElement).value);
  }

  protected onKey(event: KeyboardEvent): void {
    const last = this.rows().length - 1;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open()) this.show();
        else this.move(event.key === 'ArrowDown' ? Math.min(this.active() + 1, last) : Math.max(this.active() - 1, 0));
        return;
      case 'Home':
      case 'End':
        if (!this.open()) return;
        event.preventDefault();
        this.move(event.key === 'Home' ? 0 : last);
        return;
      case 'Enter':
      case ' ':
        event.preventDefault(); // the button's own click would open and close it again
        if (this.open()) this.pick(this.rows()[this.active()].value);
        else this.show();
        return;
      case 'Escape':
        if (!this.open()) return;
        event.preventDefault();
        event.stopPropagation(); // not also whatever Escape closes around the chip
        this.open.set(false);
        return;
      case 'Tab':
        this.open.set(false);
        return;
    }
  }

  /** Firefox clicks a button when the space bar comes up, whatever its keydown did. */
  protected onKeyUp(event: KeyboardEvent): void {
    if (event.key === ' ') event.preventDefault();
  }

  /** The keyboard left the chip (Tab, or a click elsewhere that took the focus). */
  protected onFocusOut(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (!to || !this.host.nativeElement.contains(to)) this.open.set(false);
  }

  private show(): void {
    this.active.set(Math.max(this.rows().findIndex((o) => o.value === this.current()), 0));
    this.mouseAt = null;
    this.open.set(true);
    // Safari does not move the keyboard to a button on a click: the arrows would go nowhere
    this.button().nativeElement.focus({ preventScroll: true });
    afterNextRender(() => this.place(), { injector: this.injector });
  }

  /**
   * Fits the list to the window once it is drawn: no lower than the window has room for (the
   * list scrolls inside; the page moves up when even MIN_ROOM is not there), and never past the
   * window's sides.
   */
  private place(): void {
    const list = this.list()?.nativeElement;
    const view = this.doc.defaultView;
    if (!list || !view) return;

    const chip = this.host.nativeElement.getBoundingClientRect();
    const room = Math.max(view.innerHeight - chip.bottom - 6 - EDGE, MIN_ROOM);
    list.style.setProperty('--fchip-room', `${Math.round(room)}px`);

    const width = this.doc.documentElement.clientWidth;
    const box = list.getBoundingClientRect();
    let shift = 0;
    if (box.right > width - EDGE) shift = width - EDGE - box.right;
    if (box.left + shift < EDGE) shift = EDGE - box.left;
    list.style.translate = shift ? `${Math.round(shift)}px 0` : '';

    if (box.bottom > view.innerHeight - EDGE) list.scrollIntoView?.({ block: 'nearest' });
    this.move(this.active());
  }

  /** Puts the keyboard's row at `index`, and that row inside the list's own scroll. */
  private move(index: number): void {
    this.active.set(index);
    const list = this.list()?.nativeElement;
    const row = list?.children[index] as HTMLElement | undefined;
    if (!list || !row) return;
    const pad = 6;
    if (row.offsetTop - pad < list.scrollTop) list.scrollTop = row.offsetTop - pad;
    else if (row.offsetTop + row.offsetHeight + pad > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight + pad - list.clientHeight;
    }
  }
}
