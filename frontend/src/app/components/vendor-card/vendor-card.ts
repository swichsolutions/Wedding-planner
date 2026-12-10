import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { cityDisplayEn } from '../../core/city-name';
import { LanguageService } from '../../i18n/language.service';
import { Vendor } from '../../core/vendor.models';
import { WishlistService } from '../../core/wishlist.service';
import { BudgetVendorsService } from '../../core/budget-vendors.service';
import { AuthService } from '../../core/auth.service';
import { sizedImage } from '../../core/images';
import { formatGel } from '../../core/money';
import { nameInitial } from '../../core/name-initial';
import { ScrollSettled } from '../../core/scroll-settled.directive';

/** Photo-forward vendor card — the workhorse pattern reused on home + browse. */
@Component({
  selector: 'app-vendor-card',
  imports: [RouterLink, TranslatePipe, ScrollSettled],
  templateUrl: './vendor-card.html',
  styleUrl: './vendor-card.scss',
})
export class VendorCard {
  readonly vendor = input.required<Vendor>();
  /** In the first row of a list: the photo shouldn't wait for the scroll. */
  readonly eager = input(false);
  /** The list's first card: its photo is likely the page's largest picture, so it loads first. */
  readonly priority = input(false);

  private readonly lang = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  protected readonly cityLabel = computed(() => {
    const v = this.vendor();
    return this.lang.current() === 'en' && v.citySlug ? cityDisplayEn(v.citySlug) : v.city;
  });
  /** The name's first letter, shown where the photo would be while a vendor has none. */
  protected readonly initial = computed(() => nameInitial(this.vendor().name));
  /** The photos the card flips through (the catalog list sends the first five). */
  protected readonly photos = computed(() => this.vendor().photos);
  /** The photo the card shows now. */
  protected readonly shown = signal(0);
  /** Photos up to this one are fetched: the cover at first, the next one once a pointer is on
   *  the card, and always one past the photo shown, so a flip never lands on an empty frame. */
  protected readonly loadedUpTo = signal(0);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');

  /** A photo at the card's size (about 350px wide, twice that on a phone's screen), not the stored 2560px. */
  protected sized(url: string): string | null {
    return sizedImage(url, 800);
  }

  protected loadAhead(upTo: number): void {
    const last = this.photos().length - 1;
    const target = Math.min(upTo, last);
    if (target > this.loadedUpTo()) this.loadedUpTo.set(target);
  }

  /** An arrow: slide the row to photo `i`. */
  protected go(i: number): void {
    const row = this.track()?.nativeElement;
    if (!row) return;
    const target = Math.max(0, Math.min(i, this.photos().length - 1));
    this.loadAhead(target + 1);
    this.shown.set(target);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: target * row.clientWidth, behavior: still ? 'auto' : 'smooth' });
  }

  /** The row came to rest (a swipe, a trackpad, or an arrow's slide ending). */
  protected onSettled(row: HTMLElement): void {
    const i = row.clientWidth ? Math.round(row.scrollLeft / row.clientWidth) : 0;
    this.shown.set(i);
    this.loadAhead(i + 1);
  }
  /** The profile link's tooltip: what the name alone doesn't say (category and city). */
  protected readonly linkTitle = computed(() => {
    const v = this.vendor();
    void this.lang.current();
    const where = [this.translate.instant(v.categoryKey), this.cityLabel()].filter(Boolean).join(', ');
    return where ? `${v.name} – ${where}` : v.name;
  });
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly budgetVendors = inject(BudgetVendorsService);

  /** Couples only — the badge means nothing to a guest or a vendor/admin browsing. */
  protected readonly inBudget = computed(
    () => this.auth.isCouple() && this.budgetVendors.hasVendor(this.vendor().id),
  );

  /**
   * Guests see the heart (it routes to couple sign-up); couples use it. A
   * signed-in vendor/admin gets no heart at all — wishlists are a couple
   * feature, and sending them to /signup just bounces them straight back to
   * their own dashboard (a confusing teleport).
   */
  protected readonly showSave = computed(() => !this.auth.user() || this.auth.isCouple());
  /** True for the moment after a tap saved the vendor: the heart's pop (styles/_components.scss). */
  protected readonly justSaved = signal(false);

  protected toggleSave(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    // Saving is a couple-account feature — send everyone else to couple sign-up first,
    // remembering the vendor and the page: they come back here with it saved.
    if (!this.auth.isCouple()) {
      this.wishlist.rememberSave(this.vendor().id);
      this.router.navigate(['/signup'], {
        queryParams: { returnUrl: this.router.url },
      });
      return;
    }

    const was = this.wishlist.isSaved(this.vendor().id);
    this.wishlist.toggle(this.vendor().id);
    // the heart pops when this tap saved it (not when it un-saved, or was ignored mid-request)
    this.justSaved.set(!was && this.wishlist.isSaved(this.vendor().id));
  }

  protected formatPrice(amount: number): string {
    return formatGel(amount, this.lang.current());
  }
}
