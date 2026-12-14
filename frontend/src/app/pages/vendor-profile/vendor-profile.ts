import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  PLATFORM_ID,
  RESPONSE_INIT,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subject, catchError, map, merge, of, switchMap } from 'rxjs';

import { fitTitle, seoTitle } from '../../core/page-title';
import { trapTabKey } from '../../core/a11y';
import { DRIVER_OPTIONS, REGIONS, SERVICE_FEATURES, categoryKey, groupOf, offerKey, servicesAmong, stylesFor } from '../../core/catalog';
import { cityDisplayEn, cityLocativeKa } from '../../core/city-name';
import { breadcrumbList, catalogTrail, setJsonLd as writeJsonLd, webPage } from '../../core/structured-data';
import { LanguageService } from '../../i18n/language.service';
import { AuthModalService } from '../../core/auth-modal.service';
import { AuthService } from '../../core/auth.service';
import { MessageService } from '../../core/message.service';
import { PageBehind } from '../../core/page-behind.service';
import { VendorService } from '../../core/vendor.service';
import { Vendor } from '../../core/vendor.models';
import { Review, ReviewService } from '../../core/review.service';
import { ContactForm } from '../../components/contact-form/contact-form';
import { ShareButton } from '../../components/share-button/share-button';
import { BudgetVendorsService } from '../../core/budget-vendors.service';
import { ConfirmService } from '../../core/confirm.service';
import { ToastService } from '../../core/toast.service';
import { WishlistService } from '../../core/wishlist.service';
import { MARKABLE_CATEGORIES, PlanPhotosService } from '../../core/plan-photos.service';
import { blurredImage, sizedImage } from '../../core/images';
import { Box, FlightTiming, cssTimeMs, flyFrom, flyTo, onScreen, photoBox } from '../../core/photo-flight';
import { ScrollSettled } from '../../core/scroll-settled.directive';
import { formatGel } from '../../core/money';
import { phoneHref, phoneMasked, phoneText } from '../../core/phone';
import { nameInitial } from '../../core/name-initial';
import { formatDate } from '../../core/dates';
import { videosOf } from '../../core/video-links';
import { VideoPlayer } from '../../components/video-player/video-player';

const JSON_LD_ID = 'vendor-jsonld';

type LoadParams = { category: string; city: string; slug: string };

/**
 * schema.org's kind of business per category, where it has one; the rest stay LocalBusiness.
 * (A photographer or a band has no LocalBusiness subtype on schema.org.)
 */
const SCHEMA_TYPES: Record<string, string> = {
  darbazi: 'EventVenue',
  'khelis-motseris-sivrtse': 'EventVenue',
  keiteringi: 'FoodEstablishment',
  floristi: 'Florist',
  torti: 'Bakery',
  tkbileuli: 'Bakery',
  makiaji: 'BeautySalon',
  saloni: 'BeautySalon',
  movla: 'BeautySalon',
  'tmis-stili': 'HairSalon',
  manikiuri: 'NailSalon',
  kaba: 'ClothingStore',
  kostiumi: 'ClothingStore',
  pekhsatsmeli: 'ShoeStore',
  bechdebi: 'JewelryStore',
  transporti: 'AutoRental',
};

@Component({
  selector: 'app-vendor-profile',
  imports: [RouterLink, TranslatePipe, NgTemplateOutlet, ContactForm, ShareButton, VideoPlayer, ScrollSettled],
  host: { class: 'theme-brand' },
  templateUrl: './vendor-profile.html',
  styleUrl: './vendor-profile.scss',
})
export class VendorProfile implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly vendorService = inject(VendorService);
  private readonly reviewSvc = inject(ReviewService);
  protected readonly auth = inject(AuthService);
  private readonly authModal = inject(AuthModalService);
  private readonly messageDrafts = inject(MessageService);
  private readonly pageBehind = inject(PageBehind);
  protected readonly budgetVendors = inject(BudgetVendorsService);
  protected readonly wishlist = inject(WishlistService);
  /** True for the moment after a tap saved the vendor: the heart's pop (styles/_components.scss). */
  protected readonly justSaved = signal(false);
  protected readonly planPhotos = inject(PlanPhotosService);

  /** Couples can mark venue, décor, flower, rental and cake photos for their banner (B7). */
  protected readonly canMark = computed(
    () => this.auth.isCouple() && MARKABLE_CATEGORIES.includes(this.vendor()?.categorySlug ?? ''),
  );

  protected isMarked(photoId: number): boolean {
    return !!this.planPhotos.markedVendorPhoto(photoId);
  }
  private readonly confirmSvc = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly translate = inject(TranslateService);
  private readonly lang = inject(LanguageService);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** SSR only (null in the browser) — lets a dead URL answer with a real 404. */
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  protected readonly vendor = signal<Vendor | undefined>(undefined);
  /** The business's videos, from the links it saved (YouTube, Instagram). */
  protected readonly videos = computed(() => videosOf(this.vendor()?.videoLinks));
  protected readonly loaded = signal(false);
  protected readonly loadError = signal(false);
  private lastParams: LoadParams | null = null;
  private readonly retry$ = new Subject<LoadParams>();
  protected readonly activePhoto = signal(0);
  protected readonly lightboxOpen = signal(false);
  /** The full-screen photo is on its way back into the page: still drawn, and takes no orders. */
  protected readonly lightboxClosing = signal(false);
  /** Stored files the full-screen view has finished loading (see lightboxSrc). */
  private readonly sharp = signal<ReadonlySet<string>>(new Set());
  private readonly sharpAsked = new Set<string>();
  protected readonly contactOpen = signal(false);
  /** The number on the call button, in groups, and the link that dials it. */
  protected readonly phoneText = phoneText;
  protected readonly phoneHref = phoneHref;
  protected readonly phoneMasked = phoneMasked;
  /** Computers: „ნომრის ნახვა" was pressed on this profile, the number is whole. */
  protected readonly numberShown = signal(false);

  /** Phones: the page's own contact buttons are on screen, so the bar at the bottom steps aside. */
  protected readonly contactInView = signal(false);
  private readonly contactBlock = viewChild<ElementRef<HTMLElement>>('contactBlock');
  private contactTrigger: HTMLElement | null = null;
  /** One ContactClick per profile visit — the first interaction counts, repeats don't inflate. */
  private contactTracked = false;

  // ---- reviews ----
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly reviews = signal<Review[]>([]);
  protected readonly myRating = signal(0);
  protected readonly hoverRating = signal(0);
  protected readonly reviewBody = signal('');
  protected readonly ratingMissing = signal(false);
  protected readonly submitBusy = signal(false);
  protected readonly submitSuccess = signal(false);
  /** i18n key of the review form's failure message, or null. */
  protected readonly submitError = signal<string | null>(null);
  protected readonly myReview = computed(() => this.reviews().find((r) => r.mine));
  /** The account (email, null when signed out) the shown reviews were fetched for. */
  private reviewsFor: string | null = null;

  constructor() {
    // The contact bar (phones) leaves while the page's own contact buttons are in view. The
    // margins take off the header at the top and the bar's own height at the bottom.
    effect((onCleanup) => {
      const block = this.contactBlock()?.nativeElement;
      if (!block || !this.isBrowser || typeof IntersectionObserver === 'undefined') return;
      const watch = new IntersectionObserver(([entry]) => this.contactInView.set(entry.isIntersecting), {
        rootMargin: '-68px 0px -76px 0px',
      });
      watch.observe(block);
      onCleanup(() => watch.disconnect());
    });

    // Route params and manual retries feed ONE stream; switchMap cancels the
    // in-flight request whenever either emits, so a slow older response can
    // never land after a newer navigation and write the wrong vendor's
    // title/meta/JSON-LD. paramMap emits synchronously, so SSR still resolves
    // the vendor (and its meta) before serialization.
    merge(
      this.route.paramMap.pipe(
        map((pm) => ({
          category: pm.get('category') ?? '',
          city: pm.get('city') ?? '',
          slug: pm.get('slug') ?? '',
        })),
      ),
      this.retry$,
    )
      .pipe(
        switchMap((params) => {
          this.lastParams = params;
          this.loadError.set(false);
          // Back to the skeleton while fetching — also on vendor→vendor
          // navigation, where the previous vendor's page would otherwise linger.
          this.loaded.set(false);
          this.vendor.set(undefined);
          return this.vendorService.getBySlug(params.category, params.city, params.slug).pipe(
            map((v) => ({ v, failed: false })),
            catchError(() => of({ v: undefined as Vendor | undefined, failed: true })),
          );
        }),
        // retry$ never completes, so without this the subscription outlives the
        // component: a slow response would land after navigation and rewrite the
        // NEXT page's title/meta/JSON-LD (and count a phantom profile view).
        takeUntilDestroyed(),
      )
      .subscribe(({ v, failed }) => {
        this.vendor.set(v);
        this.activePhoto.set(0);
        this.loaded.set(true);
        this.loadError.set(failed);
        this.applySeo(v, failed);
        // Fresh page = fresh review form: without this, vendor→vendor navigation
        // carries the previous vendor's draft/rating/"review saved" state onto
        // the new page (loadReviews re-prefills from the visitor's own review).
        this.myRating.set(0);
        this.hoverRating.set(0);
        this.reviewBody.set('');
        this.ratingMissing.set(false);
        this.submitSuccess.set(false);
        this.submitError.set(null);
        if (v) this.loadReviews(v.id);
        else this.reviews.set([]);
        // Their city changed since this address was shared: send everyone on, permanently.
        if (v && v.citySlug && v.citySlug !== this.lastParams?.city) {
          const to = `/${v.categorySlug}/${v.citySlug}/${v.slug}`;
          if (this.responseInit) {
            this.responseInit.status = 301;
            this.responseInit.headers = { Location: to };
          } else {
            void this.router.navigateByUrl(to, { replaceUrl: true });
          }
          return;
        }
        // Dead URLs must answer 404 so crawlers drop them; a transient API
        // failure is 503 so live pages aren't deindexed over a hiccup.
        if (this.responseInit) this.responseInit.status = failed ? 503 : v ? 200 : 404;
        // Engagement stats: one view per loaded profile, browser only — the SSR
        // pass and crawlers must not count.
        this.contactTracked = false;
        this.numberShown.set(false);
        if (v && this.isBrowser) this.vendorService.trackView(v.id);
      });

    // The language switch leaves this page open (a review draft must survive it, see
    // App.redrawPublicPage), so the title and description are written again in the new language.
    this.translate.onLangChange.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.loaded()) this.applySeo(this.vendor(), this.loadError());
    });

    // A couple who signs in through the header window stays on this page, and the reviews
    // were fetched before that: without their own review marked `mine` they would get an
    // empty form for a review they already wrote. Fetch again when the account changes
    // (signing out too: the form must not keep the last couple's review). user() only wakes
    // the effect; the comparison reads sessionUser(), which doesn't blink at hydration.
    effect(() => {
      this.auth.user();
      const v = untracked(this.vendor);
      if (v && this.reviewsFor !== (this.auth.sessionUser()?.email ?? null)) {
        untracked(() => this.loadReviews(v.id));
      }
    });

    // Someone wrote to this business before they had an account, went to sign up (or their
    // session had run out) and is back as a couple: the form opens again and sends what they
    // wrote (ContactForm does the sending; the text waited in MessageService). Not counted as
    // a contact again: the press that started it was.
    effect(() => {
      const v = this.vendor();
      if (!v || !this.isBrowser || !this.auth.isCouple()) return;
      untracked(() => {
        if (!this.contactOpen() && this.messageDrafts.draftFor(v.id)) this.openContact(false);
      });
    });

    // The thumbnail strip follows the photo shown (2026-12-03: on a phone only ~4 thumbnails
    // fit, and after the arrows went past them nobody could tell which photo this was or
    // when the photos ended). Scroll the strip itself, sideways only: scrollIntoView would
    // also move the page up or down.
    // The photos themselves follow too when the arrows, a thumbnail or the full-screen view
    // changed the photo; a finger's own drag already put them there (see rowShows).
    effect(() => {
      const i = this.activePhoto();
      if (!this.isBrowser || !this.vendor()) return;
      requestAnimationFrame(() => {
        const smooth: ScrollBehavior = this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
          .matches ? 'auto' : 'smooth';
        const strip = this.host.nativeElement.querySelector('.gallery__thumbs') as HTMLElement | null;
        const thumb = strip?.children[i] as HTMLElement | undefined;
        if (strip && thumb) {
          const s = strip.getBoundingClientRect();
          const t = thumb.getBoundingClientRect();
          const left = strip.scrollLeft + (t.left - s.left) - (strip.clientWidth - t.width) / 2;
          strip.scrollTo({ left: Math.max(0, left), behavior: smooth });
        }
        this.moveRow(this.row('.gallery__track'), i, smooth);
        // The full-screen row is placed by openLightbox before it is first drawn.
        const lb = this.row('.lightbox__track');
        if (lb && this.rowShows.has(lb)) this.moveRow(lb, i, smooth);
      });
    });

    // The full-screen view asks for the stored file of the photo shown and of its neighbours;
    // until one has come, lightboxSrc shows the copy the page already has.
    effect(() => {
      const v = this.vendor();
      const i = this.activePhoto();
      if (!this.isBrowser || !v || !this.lightboxOpen()) return;
      for (const p of [v.photos[i], v.photos[i + 1], v.photos[i - 1]]) if (p) this.sharpen(p.url);
    });

    // Move focus into the contact dialog when it opens (a11y focus management).
    // setTimeout (macrotask) so the child <app-contact-form> inputs have rendered.
    effect(() => {
      if (!this.isBrowser || !this.contactOpen()) return;
      setTimeout(() => {
        const card = this.host.nativeElement.querySelector('.cmodal');
        // Prefer the first field so the user can type immediately; fall back to the close button.
        const el = (card?.querySelector('#cf-name') ??
          card?.querySelector('.cmodal__close')) as HTMLElement | null;
        el?.focus();
      });
    });
  }

  protected retryLoad(): void {
    if (this.lastParams) this.retry$.next(this.lastParams);
  }

  /** Current app URL for sign-in returnUrl (mirrors the vendor-card save flow). */
  protected currentUrl(): string {
    return this.router.url;
  }

  /**
   * The arrow above the photos. A visitor who came from a page of this site goes back to it (the
   * list as they left it), under the word „უკან": Beka, 2026-12-11, who pressed the arrow on a
   * profile opened from a list and landed on the category's city page instead. With nothing of
   * ours behind (a search result, a shared link) it stays the link below, which is also what the
   * server draws, so search engines keep finding the city page from every profile.
   */
  protected readonly canReturn = this.pageBehind.canReturn;

  protected goBack(): void {
    this.pageBehind.back();
  }

  /** "Up" goes to the vendor's own category×city landing page, not the generic browse. */
  protected backLink(): string {
    const v = this.vendor();
    // no city name, no landing page (it answers 404): back to the catalog then
    return v && v.categorySlug && v.citySlug && v.city.trim() ? `/${v.categorySlug}/${v.citySlug}` : '/vendors';
  }

  protected backLabel(): string {
    const v = this.vendor();
    if (!v || !v.categorySlug || !v.citySlug || !v.city.trim()) return this.translate.instant('profile.backToVendors');
    const plural = this.translate.instant(
      categoryKey(v.categorySlug).replace('category.', 'categoryPlural.'),
    );
    return this.lang.current() === 'en'
      ? `${plural} in ${cityDisplayEn(v.citySlug)}`
      : `${plural} ${cityLocativeKa(v.city)}`;
  }

  // ---- "add to my budget list" ----

  /** Guests see it (it routes to sign-up); a signed-in vendor/admin gets nothing. */
  protected readonly showAddToBudget = computed(() => !this.auth.user() || this.auth.isCouple());

  protected readonly inBudget = computed(() => {
    const v = this.vendor();
    return !!v && this.budgetVendors.hasVendor(v.id);
  });

  /** Guards the whole confirm→add round trip — a double-click (or a double-click on
   *  the confirm dialog's button) must add the vendor once, not twice. */
  protected readonly addingToBudget = signal(false);

  protected addToBudget(): void {
    const v = this.vendor();
    if (!v || this.addingToBudget()) return;

    if (!this.auth.isCouple()) {
      this.router.navigate(['/signup'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    if (this.budgetVendors.hasVendor(v.id)) return; // already added — button shows that state

    // A different vendor already occupies this category (e.g. another photographer) —
    // confirm before adding a second one, rather than silently duplicating the slot.
    const existing = this.budgetVendors.itemsInCategory(v.categorySlug);
    if (existing.length > 0) {
      this.addingToBudget.set(true); // held through the confirm dialog too, not just the request
      void this.confirmSvc
        .confirm({
          title: 'profile.addToListConfirmTitle',
          body: 'profile.addToListConfirmBody',
          detail: this.translate.instant(v.categoryKey),
          confirmLabel: 'profile.addToListConfirmBtn',
        })
        .then((ok) => {
          if (ok) this.doAddToBudget(v);
          else this.addingToBudget.set(false);
        });
      return;
    }
    this.addingToBudget.set(true);
    this.doAddToBudget(v);
  }

  private doAddToBudget(v: Vendor): void {
    this.budgetVendors
      // the unit goes along: a per-guest / per-kg / per-hour price is not the whole planned amount
      .addVendor({ id: v.id, name: v.name, categorySlug: v.categorySlug, priceFrom: v.priceFrom, priceUnit: v.priceUnit })
      .subscribe({
        next: () => {
          this.addingToBudget.set(false);
          this.toast.success('profile.addToListDone');
        },
        error: () => {
          this.addingToBudget.set(false);
          this.toast.error('budgetPage.saveError');
        },
      });
  }

  /**
   * The call button. Where the number's end is hidden (computers, see the template and
   * `.reach__call.is-masked`), the first click only shows it and dials nothing; either way it
   * is the contact we count. The media query here is the one in vendor-profile.scss: change
   * them together.
   */
  protected callClick(event: Event, phone: string): void {
    const hidden = !this.numberShown() && !!phoneMasked(phone) && this.isBrowser &&
      typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (hidden) {
      event.preventDefault();
      this.numberShown.set(true);
    }
    this.trackContact();
  }

  /** Called from every contact affordance (call/WhatsApp/social/map/message). */
  protected trackContact(): void {
    const v = this.vendor();
    if (!v || this.contactTracked || !this.isBrowser) return;
    this.contactTracked = true;
    this.vendorService.trackContact(v.id);
  }

  protected openContact(counted = true): void {
    if (counted) this.trackContact();
    this.contactTrigger = this.doc.activeElement as HTMLElement | null;
    this.contactOpen.set(true);
    this.doc.body.style.overflow = 'hidden'; // lock background scroll
  }

  protected closeContact(): void {
    // Closed by hand: a message that was waiting for an account is dropped with it. Leaving the
    // page for sign-up does not come through here, so that one keeps waiting.
    this.messageDrafts.forgetDraft();
    this.contactOpen.set(false);
    this.doc.body.style.overflow = '';
    this.contactTrigger?.focus(); // restore focus to the trigger (a11y)
    this.contactTrigger = null;
  }

  /** Close when the dimmed backdrop (not the card) is clicked. */
  protected onContactBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeContact();
  }

  protected selectPhoto(i: number): void {
    this.activePhoto.set(i);
  }

  private photoCount(): number {
    return this.vendor()?.photos.length ?? 0;
  }

  protected prev(): void {
    const n = this.photoCount();
    if (n > 1) this.activePhoto.update((i) => (i - 1 + n) % n);
  }

  protected next(): void {
    const n = this.photoCount();
    if (n > 1) this.activePhoto.update((i) => (i + 1) % n);
  }

  // ---- photo rows the finger drags (2026-12-03): on the page and in the full-screen view ----
  // The browser scrolls them, with its own snap and momentum, so a swipe feels like the phone's
  // own photo viewer, goes one way only and never moves the page as well. The page hears only
  // when a row has come to rest (ScrollSettled), never during the slide.
  /** The photo each row last came to rest on. Rows are compared with this, never with their
   *  live position: mid-swipe that has already moved on, and scrolling back fought the finger. */
  private readonly rowShows = new WeakMap<HTMLElement, number>();

  private row(selector: string): HTMLElement | null {
    return this.host.nativeElement.querySelector(selector) as HTMLElement | null;
  }

  /** From one photo's start to the next one's (a photo's width and the gap). */
  private rowStep(row: HTMLElement): number {
    const [a, b] = Array.from(row.children) as HTMLElement[];
    if (!a) return 1;
    return b ? b.getBoundingClientRect().left - a.getBoundingClientRect().left : a.offsetWidth || 1;
  }

  /** The photo the row is showing now. The last can't reach the start, so it rounds to it. */
  private rowIndex(row: HTMLElement): number {
    const n = row.children.length;
    if (row.scrollLeft >= row.scrollWidth - row.clientWidth - 2) return n - 1;
    return Math.min(n - 1, Math.max(0, Math.round(row.scrollLeft / this.rowStep(row))));
  }

  /** Brings a row to photo i, unless it is already resting there. */
  private moveRow(row: HTMLElement | null, i: number, behavior: ScrollBehavior): void {
    if (!row || this.rowShows.get(row) === i) return;
    row.scrollTo({ left: i * this.rowStep(row), behavior });
  }

  protected onRowSettled(row: HTMLElement): void {
    const i = this.rowIndex(row);
    this.rowShows.set(row, i);
    if (i !== this.activePhoto()) this.activePhoto.set(i);
  }

  protected openPhoto(i: number): void {
    this.activePhoto.set(i);
    this.openLightbox();
  }

  /** Photos near the one shown load now, so they are there before they slide in. */
  protected loadingFor(i: number, reach: number): 'eager' | 'lazy' {
    return Math.abs(i - this.activePhoto()) <= reach ? 'eager' : 'lazy';
  }

  /** The soft background beside a photo. From Cloudinary it comes blurred already (a small
   *  file, nothing for the phone to blur while the photo slides); elsewhere CSS blurs it. */
  protected backdrop(url: string): { src: string; baked: boolean } {
    const baked = blurredImage(url);
    return baked ? { src: baked, baked: true } : { src: this.sized(url, 320), baked: false };
  }

  private lightboxTrigger: HTMLElement | null = null;

  // ---- the full-screen view opens out of the photo and closes back into it (2026-12-11) ----
  // core/photo-flight.ts moves the photo; the dark behind it comes and goes in the styles. With
  // "reduce motion", or when the page's photo can't be found on the screen, it opens and closes
  // at once, as it always did.
  /** The flight under way, if any. */
  private flight: Animation | null = null;
  /** The page's photo, hidden while its full-screen copy is in the air: it is one photo, not two. */
  private flownFrom: HTMLImageElement | null = null;

  /**
   * What the full-screen view shows for a photo: the stored file once the browser has it, and
   * until then the copy the page already shows. That copy is there at once, so the view never
   * opens on an empty black screen, and it is what grows out of the page. The two have the same
   * shape, and the view is never wider than the copy (1400px against 1600), so the photo does
   * not move when the stored file takes over.
   */
  protected lightboxSrc(url: string): string {
    return this.sharp().has(url) ? url : this.sized(url, 1600);
  }

  private sharpen(url: string): void {
    if (this.sharpAsked.has(url) || this.sized(url, 1600) === url) return;
    this.sharpAsked.add(url);
    const file = new Image();
    file.src = url;
    // decode(): loaded and ready to draw, so the swap never shows a gap. A file that fails
    // leaves the page's copy in place.
    const ready = typeof file.decode === 'function'
      ? file.decode()
      : new Promise<void>((ok, no) => {
          file.onload = () => ok();
          file.onerror = no;
        });
    ready.then(
      () => this.sharp.update((had) => new Set(had).add(url)),
      () => {},
    );
  }

  private reducedMotion(): boolean {
    return !!this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** A flight's length and curve, from the same tokens the styles use for the dark behind it. */
  private flightTiming(duration: string): FlightTiming {
    const style = this.doc.defaultView!.getComputedStyle(this.host.nativeElement);
    return {
      duration: cssTimeMs(style.getPropertyValue(duration)) ?? 300,
      easing: style.getPropertyValue('--ease-out').trim() || 'ease-out',
    };
  }

  /** The page's own photo i, and where on the screen it shows. */
  private pagePhoto(i: number): { img: HTMLImageElement; box: Box } | null {
    const img = this.row('.gallery__track')?.children[i]?.querySelector(
      'img:not(.gallery__backdrop)',
    ) as HTMLImageElement | null;
    const box = img ? photoBox(img) : null;
    return img && box ? { img, box } : null;
  }

  private lightboxPhoto(i: number): HTMLImageElement | null {
    return (this.row('.lightbox__track')?.children[i]?.querySelector('img') ?? null) as HTMLImageElement | null;
  }

  private takeFlight(flight: Animation, from: HTMLImageElement): void {
    this.landFlight();
    this.flight = flight;
    this.flownFrom = from;
    from.style.visibility = 'hidden';
  }

  private landFlight(): void {
    if (this.flownFrom) this.flownFrom.style.visibility = '';
    this.flownFrom = null;
    this.flight = null;
  }

  protected openLightbox(): void {
    if (this.photoCount() === 0 || this.lightboxOpen()) return;
    this.lightboxTrigger = this.doc.activeElement as HTMLElement | null;
    // Lock the page first: where its scrollbar goes away the page moves a little, and the
    // photo is measured where it then is.
    this.doc.body.style.overflow = 'hidden';
    const from = this.isBrowser && !this.reducedMotion() ? this.pagePhoto(this.activePhoto()) : null;
    this.lightboxOpen.set(true);
    if (this.isBrowser) {
      // The full-screen row is new: put it on the photo before it is first drawn, so it never
      // shows the first photo for a moment and jumps.
      afterNextRender(
        () => {
          const lb = this.row('.lightbox__track');
          if (!lb) return;
          const i = this.activePhoto();
          lb.scrollLeft = i * this.rowStep(lb);
          this.rowShows.set(lb, i);
          // ...and, before it is first drawn, over the page's photo: it grows from there.
          const img = this.lightboxPhoto(i);
          const own = img ? photoBox(img) : null;
          const flight = img && own && from ? flyFrom(img, own, from.box, this.flightTiming('--dur-slow')) : null;
          if (!flight || !from) return;
          this.takeFlight(flight, from.img);
          const landed = () => {
            if (this.flight === flight) this.landFlight();
          };
          flight.finished.then(landed, landed);
        },
        { injector: this.injector },
      );
      // setTimeout: the dialog renders after this handler returns.
      setTimeout(() =>
        (this.host.nativeElement.querySelector('.lightbox__close') as HTMLElement | null)?.focus(),
      );
    }
  }

  protected closeLightbox(): void {
    if (!this.lightboxOpen() || this.lightboxClosing()) return;
    const back = this.isBrowser && !this.reducedMotion() ? this.flyBack() : null;
    if (!back) {
      this.endLightbox();
      return;
    }
    this.lightboxClosing.set(true);
    const end = () => this.endLightbox();
    back.finished.then(end, end);
  }

  /** Sends the photo shown back to its place on the page. Null when there is no such place. */
  private flyBack(): Animation | null {
    // closed while it was still opening: it turns round where it is
    if (this.flight?.playState === 'running') {
      this.flight.reverse();
      return this.flight;
    }
    const i = this.activePhoto();
    const img = this.lightboxPhoto(i);
    const own = img ? photoBox(img) : null;
    const gallery = this.row('.gallery__track');
    const view = this.doc.defaultView;
    if (!img || !own || !gallery || !view) return null;
    // Let the page go first, so its scrollbar is back and the photo is where it will stay.
    this.doc.body.style.overflow = '';
    // The page's row follows the full-screen view and may still be sliding: put it there now,
    // behind the dark, and aim at the photo's resting place.
    gallery.scrollTo({ left: i * this.rowStep(gallery), behavior: 'instant' });
    const to = this.pagePhoto(i);
    if (!to || !onScreen(to.box, view.innerWidth, view.innerHeight)) return null;
    const flight = flyTo(img, own, to.box, this.flightTiming('--dur-base'));
    if (flight) this.takeFlight(flight, to.img);
    return flight;
  }

  private endLightbox(): void {
    // The page's photo shows again before its copy is taken away: no frame without either.
    this.landFlight();
    this.lightboxOpen.set(false);
    this.lightboxClosing.set(false);
    this.doc.body.style.overflow = '';
    this.lightboxTrigger?.focus(); // back to the zoom button that opened it (a11y)
    this.lightboxTrigger = null;
  }

  /** Keep Tab cycling inside whichever dialog is open (lightbox / contact modal). */
  protected onOverlayKeydown(event: KeyboardEvent): void {
    trapTabKey(event.currentTarget as HTMLElement, event);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (this.contactOpen()) {
      // the sign-in window may be open over the form (its last step): Escape closes that one
      const signInOnTop = this.authModal.isOpen() || this.authModal.closedJustNow();
      if (event.key === 'Escape' && !signInOnTop) this.closeContact();
      return;
    }
    if (!this.lightboxOpen() || this.lightboxClosing()) return;
    if (event.key === 'Escape') this.closeLightbox();
    else if (event.key === 'ArrowLeft') this.prev();
    else if (event.key === 'ArrowRight') this.next();
  }

  protected formatPrice(amount: number): string {
    return formatGel(amount, this.lang.current());
  }

  /** „შეინახე ჩემს ქორწილში" (guide §4): saving is a couple-account feature, so anyone else
   * goes to sign-up first and comes back here. Saving never means booked. */
  protected toggleSave(v: Vendor): void {
    if (!this.auth.isCouple()) {
      // Back here after sign-up, with the vendor saved (WishlistService.rememberSave).
      this.wishlist.rememberSave(v.id);
      this.router.navigate(['/signup'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const was = this.wishlist.isSaved(v.id);
    this.wishlist.toggle(v.id);
    this.justSaved.set(!was && this.wishlist.isSaved(v.id)); // the heart pops when this tap saved it
  }

  /** Package "what's included": one item per line. */
  protected lines(text: string | null): string[] {
    return (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  }

  /**
   * The profile's facts as one sentence, above the business's own words: name, what it is and
   * where, where else it works, the starting price, the capacity. Real data only, nothing when
   * there is none. It puts the name and the category into the page's prose (the checkers found
   * the heading's words nowhere in the text, 2026-12-08), and a profile without a bio no longer
   * has an empty „შესახებ".
   */
  protected factLine(v: Vendor): string {
    const tr = (key: string, params?: object): string => this.translate.instant(key, params);
    const category = tr(v.categoryKey);
    const place = v.city ? (this.lang.current() === 'en' ? `in ${this.cityLabel(v)}` : cityLocativeKa(this.cityLabel(v))) : '';
    const parts = [`${v.name} – ${category}${place ? ' ' + place : ''}`];
    const served = this.servedLabel(v);
    if (served) parts.push(`${tr('profile.servesAlso')}: ${served}`);
    if (v.priceFrom > 0) {
      const unit = v.priceUnit === 'event' ? '' : ` ${tr('catalog.units.' + v.priceUnit)}`;
      parts.push(`${tr('profile.from')} ${this.formatPrice(v.priceFrom)}${unit}`);
    }
    if (v.capacityMax) {
      parts.push(`${tr('profile.capacity')}: ${tr(v.capacityMin ? 'profile.capacityRange' : 'profile.capacityUpTo', { min: v.capacityMin, max: v.capacityMax })}`);
    }
    return parts.join('. ') + '.';
  }

  /** Where else the business works, as one label: „მთელი საქართველო" when that is everywhere. */
  protected servedLabel(v: Vendor): string {
    if (!v.servedRegions.length) return '';
    if (this.servesAll(v)) return this.translate.instant('vendors.anyRegion');
    return v.servedRegions.map((r) => this.translate.instant(`catalog.regions.${r}`)).join(', ');
  }

  /** Every region but its own ticked: the whole country, not the ten-name list the checkers read as one block repeated on every such profile. */
  private servesAll(v: Vendor): boolean {
    return REGIONS.filter((r) => r !== v.region).every((r) => v.servedRegions.includes(r));
  }

  /** The profile's facts block has something to show (region, venue facts, styles…). */
  protected hasDetails(v: Vendor): boolean {
    if (v.floorPlanUrl) return true; // a venue with only its floor plan still gets the section
    return !!(v.region || v.servedRegions.length || v.alsoOffers.length || this.styles(v).length ||
      v.features.length || v.capacityMax || v.setting || v.venueType);
  }

  /**
   * The styles the „სტილი" line shows: only what the business's group still offers. No group does
   * since 2026-12-13 (`STYLE_GROUPS` in core/catalog.ts), so a profile shows none, though the
   * styles ticked before are still stored.
   */
  protected styles(v: Vendor): string[] {
    const group = groupOf(v.categorySlug);
    const offered = group ? stylesFor(group) : [];
    return v.styles.filter((s) => offered.includes(s));
  }

  /**
   * What the business offers besides its own category, as label keys: the categories it ticked
   * (a venue's catering reads „კვება და ქეითერინგი"), then its services (a venue's staff, lighting,
   * sound and coordinator; a rental's sound and lighting; a band's too, with its equipment), which
   * are kept with its features.
   */
  protected offered(v: Vendor): string[] {
    return [...v.alsoOffers.map(offerKey), ...servicesAmong(v.features).map((f) => `catalog.features.${f}`)];
  }

  /**
   * The features left for „დამატებით": what the place has or the work includes. A car's driver
   * reads „მძღოლით, მძღოლის გარეშე" whichever box was ticked first.
   */
  protected extras(v: Vendor): string[] {
    const own = v.features.filter((f) => !SERVICE_FEATURES.includes(f));
    return [...own.filter((f) => !DRIVER_OPTIONS.includes(f)), ...DRIVER_OPTIONS.filter((f) => own.includes(f))];
  }

  /** The name's first letter, shown where the photos would be while a vendor has none. */
  /** A photo at the width it is shown at; the full-screen view alone takes the stored one. */
  protected sized(url: string, width: number): string {
    return sizedImage(url, width) ?? url;
  }

  protected initial(name: string): string {
    return nameInitial(name);
  }

  /** "სიღნაღი, კახეთი" — but just "თბილისი" when the city and the region are the same. */
  protected cityLabel(v: Vendor): string {
    return this.lang.current() === 'en' && v.citySlug ? cityDisplayEn(v.citySlug) : v.city;
  }

  protected locationLabel(v: Vendor): string {
    const region = v.region ? this.translate.instant(`catalog.regions.${v.region}`) : '';
    const city = v.city ? this.cityLabel(v) : '';
    if (!city) return region;
    return region && region !== city ? `${city}, ${region}` : city;
  }

  // ---- reviews ----
  private loadReviews(vendorId: number): void {
    // This subscription lives outside the main switchMap, so a vendor→vendor
    // navigation doesn't cancel it: guard each handler against the vendor that
    // is CURRENTLY shown, or a slow response paints vendor A's reviews (and
    // prefills A's draft) onto vendor B's page.
    this.reviewsFor = this.auth.sessionUser()?.email ?? null;
    this.reviewSvc
      .list(vendorId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          if (this.vendor()?.id !== vendorId) return; // stale — a newer page owns the form
          this.reviews.set(list);
          const v = this.vendor();
          if (v && list.some((r) => r.body?.trim())) this.applySeo(v);
          // Prefill the form with the visitor's existing review so resubmit = edit.
          const mine = list.find((r) => r.mine);
          this.myRating.set(mine?.rating ?? 0);
          this.reviewBody.set(mine?.body ?? '');
        },
        error: () => {
          if (this.vendor()?.id !== vendorId) return;
          this.reviews.set([]);
        },
      });
  }

  protected pickRating(star: number): void {
    this.myRating.set(star);
    this.ratingMissing.set(false);
    this.submitSuccess.set(false);
  }

  protected submitReview(): void {
    const v = this.vendor();
    if (!v) return;
    if (!this.myRating()) {
      this.ratingMissing.set(true);
      return;
    }
    this.submitBusy.set(true);
    this.submitSuccess.set(false);
    this.submitError.set(null);
    this.reviewSvc.submit(v.id, { rating: this.myRating(), body: this.reviewBody() || null }).subscribe({
      next: (saved) => {
        // By id as well as by `mine`: a list fetched before signing in has this couple's
        // earlier review without the mark, and it would then show twice.
        this.reviews.update((list) => [saved, ...list.filter((r) => !r.mine && r.id !== saved.id)]);
        this.refreshAggregate();
        this.submitBusy.set(false);
        this.submitSuccess.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitBusy.set(false);
        // 429 is the rate limit: "check your connection" would be the wrong advice
        this.submitError.set(err.status === 429 ? 'pwReset.tooMany' : 'reviews.error');
      },
    });
  }

  /** Keep the header ★-average honest after a submit, without a refetch. */
  private refreshAggregate(): void {
    const v = this.vendor();
    if (!v) return;
    const list = this.reviews();
    const count = list.length;
    const rating = count
      ? Math.round((list.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
      : null;
    this.vendor.set({ ...v, rating, reviewCount: count });
  }

  protected round(value: number | null | undefined): number {
    return Math.round(value ?? 0);
  }

  /** Georgian month names spelled out, the same on server and browser (core/dates). */
  protected formatDate(iso: string): string {
    return formatDate(iso, this.lang.current());
  }

  /** Build a social URL from a handle or a full URL. */
  protected socialUrl(value: string, base: string): string {
    const v = value.trim();
    return /^https?:\/\//i.test(v) ? v : base + v.replace(/^@/, '');
  }

  /** Ensure a pasted URL has a scheme (for the Google Maps link). */
  protected ensureHttp(value: string): string {
    const v = value.trim();
    return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  }

  // ---- SEO: per-page title/description + schema.org JSON-LD ----
  private applySeo(v: Vendor | undefined, failed = false): void {
    if (!v) {
      // Dead URL: the previous page's description/social card must not linger
      // here, and the page must not be indexed (paired with the 404/503 status).
      // A transient failure is titled as such — "not found" would be a lie
      // about a vendor that exists (the template shows a Retry view).
      const keyBase = failed ? 'profile.loadError' : 'profile.notFound';
      this.title.setTitle(this.translate.instant(`${keyBase}Title`));
      this.meta.updateTag({
        name: 'description',
        content: this.translate.instant(`${keyBase}Body`),
      });
      this.meta.removeTag("property='og:title'");
      this.meta.removeTag("property='og:description'");
      this.meta.removeTag("property='og:type'");
      this.meta.removeTag("property='og:image'");
      this.meta.updateTag({ name: 'robots', content: 'noindex' });
      this.removeJsonLd();
      return;
    }

    const category = this.translate.instant(v.categoryKey);
    const brand = this.translate.instant('brand.name');
    // „{name} – ფოტოგრაფი თბილისში": the words a couple searches; a long name drops the
    // place, then the category, so Google draws the name whole
    const place = v.city ? (this.lang.current() === 'en' ? `in ${this.cityLabel(v)}` : cityLocativeKa(this.cityLabel(v))) : '';
    const mainTitle = fitTitle([...(place ? [`${v.name} – ${category} ${place}`] : []), `${v.name} – ${category}`, v.name]);
    const pageTitle = seoTitle(mainTitle, brand);
    const description = this.seoDescription(v, category);
    const image = v.photos[0]?.url ?? '';

    this.title.setTitle(pageTitle);
    // A live profile is public: drop any noindex left by a not-found state
    // (or by a noindex page visited earlier in the same session).
    this.meta.removeTag("name='robots'");
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: mainTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'profile' });
    if (image) this.meta.updateTag({ property: 'og:image', content: image });
    else this.meta.removeTag("property='og:image'"); // no photos → no borrowed card image

    // Where the profile sits: the catalog down to its category, then its city's page (the
    // profile's own "back" link) when there is one.
    const path = `/${v.categorySlug}/${v.citySlug}/${v.slug}`;
    const tr = (key: string): string => this.translate.instant(key);
    const landing = this.backLink();
    const trail = [
      ...catalogTrail(tr, null, v.categorySlug),
      ...(landing !== '/vendors' ? [{ name: this.backLabel(), path: landing }] : []),
      { name: v.name, path },
    ];

    this.setJsonLd([
      this.businessJsonLd(v),
      webPage('WebPage', { name: v.name, description, path, lang: this.lang.current() }),
      breadcrumbList(trail),
    ]);
  }

  /**
   * The search description: the vendor's own bio. A profile with no bio, or a very short one,
   * left it empty or thin (bug sweep of 2026-11-20), so the profile's facts follow it: category
   * and city, the starting price, the capacity, the rating. Real data only, no filler.
   */
  private seoDescription(v: Vendor, category: string): string {
    const bio = v.bio.trim();
    if (bio.length >= 70) return bio.length > 155 ? bio.slice(0, 152) + '…' : bio;

    const tr = (key: string, params?: object): string => this.translate.instant(key, params);
    const facts = [`${v.name}: ${[category, this.cityLabel(v)].filter(Boolean).join(', ')}`];
    if (v.priceFrom > 0) {
      const unit = v.priceUnit === 'event' ? '' : ` ${tr('catalog.units.' + v.priceUnit)}`;
      facts.push(`${tr('profile.from')} ${this.formatPrice(v.priceFrom)}${unit}`);
    }
    if (v.capacityMax) {
      facts.push(tr(v.capacityMin ? 'profile.capacityRange' : 'profile.capacityUpTo',
        { min: v.capacityMin, max: v.capacityMax }));
    }
    if (v.rating && v.reviewCount) facts.push(tr('reviews.summaryAria', { rating: v.rating, count: v.reviewCount }));
    if (v.areasServed?.trim()) facts.push(`${tr('profile.areasServed')}: ${v.areasServed.trim()}`);

    const lead = bio ? (/[.!?…]$/.test(bio) ? bio : bio + '.') + ' ' : '';
    const text = lead + facts.join('. ') + '.';
    return text.length > 160 ? text.slice(0, 157).trimEnd() + '…' : text;
  }

  /**
   * The vendor as a schema.org LocalBusiness (the kind of business where schema.org has one for
   * the category), from the profile's real data only: its address on this site, its own pages
   * elsewhere, where it works, what it sells, how it is rated and what couples wrote.
   */
  private businessJsonLd(v: Vendor) {
    const path = `/${v.categorySlug}/${v.citySlug}/${v.slug}`;
    const sameAs = [
      v.instagram ? this.socialUrl(v.instagram, 'https://instagram.com/') : '',
      v.facebook ? this.socialUrl(v.facebook, 'https://facebook.com/') : '',
      v.website ? this.ensureHttp(v.website) : '',
    ].filter(Boolean);
    const reviews = this.reviews().filter((r) => r.body?.trim()).slice(0, 5);
    return {
      '@context': 'https://schema.org',
      '@type': SCHEMA_TYPES[v.categorySlug] ?? 'LocalBusiness',
      '@id': `${path}#business`,
      url: path,
      name: v.name,
      ...(v.bio.trim() ? { description: v.bio } : {}),
      ...(sameAs.length ? { sameAs } : {}),
      image: v.photos.map((p) => p.url),
      address: {
        '@type': 'PostalAddress',
        addressLocality: v.city,
        addressCountry: 'GE',
      },
      priceRange: v.priceRange,
      telephone: v.phone,
      // Where they work: their own region plus the ones they travel to (real data only); the
      // whole country when that is everywhere.
      ...(this.servesAll(v) && v.servedRegions.length
        ? { areaServed: { '@type': 'Country', name: 'Georgia' } }
        : v.region || v.servedRegions.length
          ? {
              areaServed: [v.region, ...v.servedRegions]
                .filter((r): r is string => !!r)
                .map((r) => ({ '@type': 'AdministrativeArea', name: this.translate.instant(`catalog.regions.${r}`) })),
            }
          : {}),
      // Packages as offers, so search engines see what's sold and from what price.
      ...(v.packages.length
        ? {
            makesOffer: v.packages.map((p) => ({
              '@type': 'Offer',
              name: p.name,
              ...(p.price ? { price: p.price, priceCurrency: 'GEL' } : {}),
              ...(p.included ? { description: this.lines(p.included).join('; ') } : {}),
            })),
          }
        : {}),
      ...(v.reviewCount
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: v.rating,
              reviewCount: v.reviewCount,
              bestRating: 5,
            },
          }
        : {}),
      // the newest written reviews (the stars-only ones are in the aggregate)
      ...(reviews.length
        ? {
            review: reviews.map((r) => ({
              '@type': 'Review',
              author: { '@type': 'Person', name: r.authorName },
              reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
              reviewBody: r.body,
              datePublished: r.createdAt,
            })),
          }
        : {}),
    };
  }

  private setJsonLd(data: unknown): void {
    // full addresses and "<" escaped (vendor-supplied text can't break out of the script tag)
    writeJsonLd(this.doc, JSON_LD_ID, data);
  }

  private removeJsonLd(): void {
    this.doc.getElementById(JSON_LD_ID)?.remove();
  }

  ngOnDestroy(): void {
    // The mobile back button destroys the component while the lightbox or contact
    // modal may still be open — release the body scroll lock or the whole site
    // stays frozen. Also drop this vendor's JSON-LD so it can't describe the next page.
    this.doc.body.style.overflow = '';
    this.removeJsonLd();
  }
}
