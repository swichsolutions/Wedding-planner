import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPreview,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { seoTitle } from '../../core/page-title';
import { AuthService, safeStorageGet, safeStorageSet } from '../../core/auth.service';
import { BUDGET_CATEGORIES, suggestedAllocation } from '../../core/budget';
import {
  Budget,
  BudgetItem,
  BudgetItemUpdate,
  BudgetPayment,
  BudgetService,
  BudgetVendorRef,
  leftToPay,
  reminderStatus,
  saveGuestBudgetDraft,
} from '../../core/budget.service';
import { formatDate, todayIso } from '../../core/dates';
import { trapTabKey } from '../../core/a11y';
import { CATEGORIES, CategoryRef, categoryPath } from '../../core/catalog';
import { BudgetVendorsService, plannedFromPrice } from '../../core/budget-vendors.service';
import { ConfirmService } from '../../core/confirm.service';
import { CoupleService } from '../../core/couple.service';
import { ToastService } from '../../core/toast.service';
import { Vendor } from '../../core/vendor.models';
import { VendorService } from '../../core/vendor.service';
import { WishlistService } from '../../core/wishlist.service';
import { FeatureLanding } from '../../components/feature-landing/feature-landing';
import { LanguageService } from '../../i18n/language.service';
import { formatGel } from '../../core/money';
import { SlideIndicator } from '../../core/slide-indicator.directive';
import { CountUp } from '../../core/count-up.directive';

type DrawerKind = 'vendor' | 'details' | 'payments';
type DetailsTrigger = 'bell' | 'note';
type MoneyField = 'estimate' | 'actualCost' | 'paid';
/** Typed in directly; paid is the sum of recorded payments. */
type EditableMoney = 'estimate' | 'actualCost';

const DRAG_HINT_KEY = 'weddingplanner.budget.dragHintSeen';

/**
 * Wedding budget planner. Two modes:
 * - Guest: the SEO-facing estimator (total → suggested split, Georgian norms) + signup CTA.
 * - Couple: the real tracker — server-backed line items (planned / agreed / paid), each
 *   linkable to a directory vendor or a free-text merchant, with notes, the next payment's due
 *   date and the payments made (deposit, instalments; B4). Paid is their sum.
 */
@Component({
  selector: 'app-budget-planner',
  imports: [
    RouterLink,
    TranslatePipe,
    NgTemplateOutlet,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPreview,
    FeatureLanding,
    SlideIndicator,
    CountUp,
  ],
  templateUrl: './budget-planner.html',
  styleUrl: './budget-planner.scss',
  host: { class: 'theme-brand', '(document:keydown.escape)': 'onEscape()' },
})
export class BudgetPlanner {
  private readonly auth = inject(AuthService);
  private readonly budgetSvc = inject(BudgetService);
  private readonly coupleSvc = inject(CoupleService);
  private readonly budgetVendors = inject(BudgetVendorsService);
  private readonly confirmSvc = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly vendorSvc = inject(VendorService);
  private readonly wishlist = inject(WishlistService);
  private readonly lang = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly isCouple = this.auth.isCouple;
  /** Signed in, but not as a couple (vendor / admin): no sign-up CTAs. */
  protected readonly otherRole = computed(() => !!this.auth.user() && !this.auth.isCouple());

  // ---- public landing (not signed in) ----
  protected readonly landingNext = [
    { key: 'nextGuests', link: '/guests' },
    { key: 'nextSeating', link: '/seating' },
  ];
  /** Bound for the landing's CTAs: sign up, keeping the visitor's estimate. */
  protected readonly signupWithDraft = (): void => this.goSignupWithDraft();
  private coupleLoadStarted = false;

  // ---- guided / overview toggle ----
  // A distinct, shareable URL (?view=overview) is the "separate page" the full ledger
  // moved to; the default ('guided') is the step-by-step per-category flow.
  protected readonly mainView = signal<'guided' | 'overview'>(
    this.route.snapshot.queryParamMap.get('view') === 'overview' ? 'overview' : 'guided',
  );

  protected setView(view: 'guided' | 'overview'): void {
    this.mainView.set(view);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: view === 'overview' ? 'overview' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  // ---- category tabs (guided view) ----
  private readonly OTHER = '__other__';
  protected readonly categoryList: CategoryRef[] = CATEGORIES;

  /** Categories picked at signup — only these (plus any category the couple already has
   *  items in) show as tabs, until "+ Add service" brings in another one. */
  protected readonly neededCategories = signal<string[]>([]);
  /** Categories added via "+ Add service" this session that have no item yet — an empty
   *  tab exists purely so the couple can start adding to it; it's not persisted itself. */
  protected readonly extraCategories = signal<Set<string>>(new Set());

  protected readonly visibleCategorySlugs = computed(() => {
    const fromItems = new Set(this.items().map((i) => i.categorySlug).filter((s): s is string => !!s));
    const wanted = new Set([...this.neededCategories(), ...fromItems, ...this.extraCategories()]);
    return this.categoryList.map((c) => c.slug).filter((slug) => wanted.has(slug));
  });

  protected readonly hasOtherItems = computed(() => this.items().some((i) => !i.categorySlug));

  /** Tab order for the guided view, including the trailing "Other" bucket when it's needed. */
  protected readonly categoryTabs = computed<string[]>(() => {
    const tabs = this.visibleCategorySlugs();
    return this.hasOtherItems() ? [...tabs, this.OTHER] : tabs;
  });

  protected readonly availableToAdd = computed(() =>
    this.categoryList.filter((c) => !this.visibleCategorySlugs().includes(c.slug)),
  );

  protected readonly activeCategory = signal<string | null>(null);

  protected categoryLabel(slug: string): string {
    if (slug === this.OTHER) return 'budgetPage.otherCategory';
    return this.categoryList.find((c) => c.slug === slug)?.key ?? slug;
  }

  protected categoryCount(slug: string): number {
    return this.items().filter((i) => (i.categorySlug ?? this.OTHER) === slug).length;
  }

  protected readonly categoryItems = computed<BudgetItem[]>(() => {
    const cat = this.activeCategory();
    if (cat === null) return [];
    return this.items()
      .filter((i) => (i.categorySlug ?? this.OTHER) === cat)
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);
  });

  /** Estimate/actual/paid totals for just the active category — a per-service
   *  budget check as the couple works step by step, not only the grand total. */
  protected readonly categorySum = computed(() => {
    const items = this.categoryItems();
    const sum = (field: MoneyField) => items.reduce((acc, i) => acc + (i[field] ?? 0), 0);
    return { estimate: sum('estimate'), actual: sum('actualCost'), paid: sum('paid') };
  });

  // ---- per-service budget calculator (guided view only — separate from the
  // plan-wide total on the Overview page) ----
  protected readonly categoryBudgets = signal<Record<string, number>>({});
  protected readonly activeCategoryTarget = computed<number | null>(() => {
    const cat = this.activeCategory();
    return cat !== null ? (this.categoryBudgets()[cat] ?? null) : null;
  });
  protected readonly categoryRemaining = computed<number | null>(() => {
    const target = this.activeCategoryTarget();
    return target === null ? null : target - this.categorySum().estimate;
  });

  private categoryBudgetSaveTimer: ReturnType<typeof setTimeout> | null = null;

  protected onCategoryBudgetInput(event: Event): void {
    const cat = this.activeCategory();
    if (cat === null) return;
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Math.max(0, Number(raw) || 0);
    // Live: update the local map immediately so Allocated/Remaining react per keystroke.
    this.categoryBudgets.update((map) => {
      const next = { ...map };
      if (value === null) delete next[cat];
      else next[cat] = value;
      return next;
    });
    if (this.categoryBudgetSaveTimer) clearTimeout(this.categoryBudgetSaveTimer);
    this.categoryBudgetSaveTimer = setTimeout(() => this.persistCategoryBudget(cat, value), 700);
  }

  private persistCategoryBudget(cat: string, value: number | null): void {
    this.categoryBudgetSaveTimer = null;
    const onError = () => this.toast.error('budgetPage.saveError');
    if (value === null) this.budgetSvc.clearCategoryBudget(cat).subscribe({ error: onError });
    else this.budgetSvc.setCategoryBudget(cat, value).subscribe({ error: onError });
  }

  protected readonly stepIndex = computed(() => this.categoryTabs().indexOf(this.activeCategory() ?? ''));

  protected selectCategory(slug: string): void {
    this.activeCategory.set(slug);
  }

  protected addService(slug: string): void {
    if (!slug) return;
    this.extraCategories.update((set) => new Set(set).add(slug));
    this.activeCategory.set(slug);
  }

  // ---- guided "add item to this category" ----
  protected readonly guidedAddBusy = signal(false);

  protected addGuidedItem(name: HTMLInputElement): void {
    const title = name.value.trim();
    const cat = this.activeCategory();
    if (!title || cat === null || this.guidedAddBusy()) return;
    this.guidedAddBusy.set(true);
    this.budgetSvc
      .addItem({ name: title, categorySlug: cat === this.OTHER ? null : cat, estimate: null })
      .subscribe({
        next: (item) => {
          this.insertGroupedAndPersist(item);
          name.value = '';
          this.guidedAddBusy.set(false);
        },
        error: () => {
          this.guidedAddBusy.set(false);
          this.toast.error('budgetPage.saveError');
        },
      });
  }

  /**
   * "Add vendor" on an empty category: create the row (named after the category,
   * same convention as adding a vendor from its own profile page) and open its
   * vendor picker immediately — no intermediate "type a name first" step.
   */
  protected addFirstVendor(cat: string): void {
    if (this.guidedAddBusy()) return;
    this.guidedAddBusy.set(true);
    const name = this.translate.instant(this.categoryLabel(cat));
    this.budgetSvc
      .addItem({ name, categorySlug: cat === this.OTHER ? null : cat, estimate: null })
      .subscribe({
        next: (item) => {
          this.insertGroupedAndPersist(item);
          this.guidedAddBusy.set(false);
          this.toggleDrawer(item, 'vendor');
        },
        error: () => {
          this.guidedAddBusy.set(false);
          this.toast.error('budgetPage.saveError');
        },
      });
  }

  // ---- tracker state (couple) ----
  protected readonly total = signal<number | null>(null);
  protected readonly items = signal<BudgetItem[]>([]);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal(false);

  protected readonly sumEstimate = computed(() => this.sum('estimate'));
  protected readonly sumActual = computed(() => this.sum('actualCost'));
  protected readonly sumPaid = computed(() => this.sum('paid'));
  /** Agreed but not yet paid, across all lines. */
  protected readonly sumLeft = computed(() => this.items().reduce((acc, i) => acc + leftToPay(i), 0));
  /** The soonest due date on a line that still has something to pay. */
  protected readonly nextDue = computed(() =>
    this.items()
      .filter((i) => i.reminderDate && !this.isPaidUp(i))
      .sort((a, b) => a.reminderDate!.localeCompare(b.reminderDate!))[0] ?? null,
  );
  protected readonly overBudget = computed(() => {
    const t = this.total();
    return t !== null && t > 0 && this.sumActual() > t;
  });

  // One open drawer at a time — either the vendor picker or the note/reminder details.
  // `src` remembers which icon opened the details drawer, so clicking the *other* icon
  // switches instead of closing (bell → note must not slam the drawer shut).
  protected readonly drawer = signal<{ id: number; kind: DrawerKind; src?: DetailsTrigger } | null>(
    null,
  );

  // One-time coach mark for drag-to-reorder; dismissed state persists per device.
  protected readonly dragHintDismissed = signal(true); // hidden until read from localStorage (SSR-safe)

  // Row detail popup (Zola-style) — resolved live from items() so edits stay in sync.
  protected readonly modalId = signal<number | null>(null);
  protected readonly modalItem = computed(() => {
    const id = this.modalId();
    return id === null ? null : (this.items().find((i) => i.id === id) ?? null);
  });

  // Modal dialog contract state: the row that opened the popup (focus returns there),
  // and the body overflow value the scroll lock replaced (null = no lock held).
  private rowTrigger: HTMLElement | null = null;
  private prevBodyOverflow: string | null = null;
  private modalWasOpen = false;
  /** Where focus lands when the popup opens (default: its close button). */
  private modalFocus: string | null = null;

  // ---- vendor picker ----
  protected readonly pickerVendors = signal<Vendor[]>([]);
  protected readonly pickerLoading = signal(false);
  protected readonly pickerQuery = signal('');
  protected readonly pickerResults = computed(() => {
    const q = this.pickerQuery().trim().toLowerCase();
    const saved = this.wishlist.ids();
    // Never offer a vendor that's already linked to another row — the same
    // photographer twice in the budget is always a mistake, not a real choice.
    const openId = this.drawer()?.id ?? null;
    const usedElsewhere = new Set(
      this.items()
        .filter((i) => i.id !== openId && i.vendor)
        .map((i) => i.vendor!.id),
    );
    return this.pickerVendors()
      .filter((v) => !usedElsewhere.has(v.id))
      .filter((v) => !q || v.name.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => {
        const aSaved = saved.includes(a.id);
        const bSaved = saved.includes(b.id);
        if (aSaved !== bSaved) return aSaved ? -1 : 1;
        if (!!a.isFeatured !== !!b.isFeatured) return a.isFeatured ? -1 : 1;
        return 0;
      })
      .slice(0, 6);
  });

  // ---- add-item form ----
  protected readonly showAdd = signal(false);
  protected readonly addBusy = signal(false);
  protected readonly vendorCategories = CATEGORIES;
  /** The catalog page for a line's category (the whole catalog for a line of the couple's own). */
  protected readonly categoryPath = categoryPath;

  // ---- guest estimator (kept — the public SEO tool) ----
  protected readonly estCategories = BUDGET_CATEGORIES;
  protected readonly estTotal = signal(30000);
  protected readonly estAmounts = signal<number[]>(suggestedAllocation(30000));
  /** The visitor changed the total or an amount: only then is the estimate theirs to carry over. */
  private estTouched = false;
  protected readonly estAllocated = computed(() =>
    this.estAmounts().reduce((a, b) => a + b, 0),
  );
  protected readonly estRemaining = computed(() => this.estTotal() - this.estAllocated());

  constructor() {
    const brand = this.translate.instant('brand.name');
    // the search title names what people type („ქორწილის ხარჯები", 2026-11-16); the heading stays
    inject(Title).setTitle(seoTitle(this.translate.instant('budgetPage.seoTitle'), brand));
    inject(Meta).updateTag({
      name: 'description',
      content: this.translate.instant('budgetPage.subtitle'),
    });

    // Load when isCouple() BECOMES true, not only when it already is at
    // construction — a guest who signs in via the navbar modal on this page
    // (or a signed-in user whose auth state settles after hydration) must get
    // the tracker without a refresh. The latch keeps it a one-time load.
    effect(() => {
      if (!this.isBrowser || !this.isCouple() || this.coupleLoadStarted) return;
      this.coupleLoadStarted = true;
      this.loadBudget();
      // After the load is underway, and via the throw-safe wrapper: a blocked
      // localStorage must never take the tracker down with it.
      this.dragHintDismissed.set(safeStorageGet(DRAG_HINT_KEY) === '1');
      this.coupleSvc.me().subscribe({
        next: (c) => this.neededCategories.set(c.neededCategories ?? []),
        error: () => {},
      });
      this.budgetSvc.categoryBudgets().subscribe({
        next: (list) => {
          const map: Record<string, number> = {};
          for (const row of list) map[row.categorySlug] = row.amount;
          this.categoryBudgets.set(map);
        },
        error: () => {},
      });
    });

    // Land the guided view on a sensible first tab once we know what to show, and
    // follow along if the couple's very last tab disappears (its one item deleted).
    effect(() => {
      const tabs = this.categoryTabs();
      if (tabs.length === 0) {
        this.activeCategory.set(null);
      } else if (this.activeCategory() === null || !tabs.includes(this.activeCategory()!)) {
        this.activeCategory.set(tabs[0]);
      }
    });

    // Modal dialog contract, driven by presence (not just closeModal()) so every
    // close path — Esc, overlay, Done, delete, the item vanishing on a resync —
    // releases the scroll lock and returns focus to the opening row.
    effect(() => {
      const open = this.modalItem() !== null;
      if (!this.isBrowser || open === this.modalWasOpen) return;
      this.modalWasOpen = open;
      if (open) {
        // Save what the lock replaces so nesting with other dialogs can't strand it.
        this.prevBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        // setTimeout: the panel renders after this effect runs. Opened for a payment: its amount.
        const target = this.modalFocus ?? '.bmodal__close';
        this.modalFocus = null;
        setTimeout(() => (this.host.nativeElement.querySelector(target) as HTMLElement | null)?.focus());
      } else {
        document.body.style.overflow = this.prevBodyOverflow ?? '';
        this.prevBodyOverflow = null;
        // The opening row may have been deleted from inside the popup — fall
        // back to #main (tabindex="-1") instead of dropping focus to <body>.
        if (this.rowTrigger?.isConnected) this.rowTrigger.focus();
        else document.getElementById('main')?.focus();
        this.rowTrigger = null;
      }
    });

    // Leaving the page with the popup open (e.g. mobile back button) must not
    // leave the site frozen behind a stranded scroll lock.
    inject(DestroyRef).onDestroy(() => {
      if (this.isBrowser && this.prevBodyOverflow !== null) {
        document.body.style.overflow = this.prevBodyOverflow;
      }
    });
  }

  protected dismissDragHint(): void {
    this.dragHintDismissed.set(true);
    if (this.isBrowser) safeStorageSet(DRAG_HINT_KEY, '1');
  }

  // =============================== tracker ===============================

  private loadBudget(): void {
    this.loadError.set(false);
    this.budgetSvc.get().subscribe({
      next: (b) => this.apply(b),
      error: () => this.loadError.set(true),
    });
  }

  protected retryLoad(): void {
    this.loadBudget();
  }

  private apply(b: Budget): void {
    // The total field keeps what is being typed: an answer that is older than the last keystroke
    // (its save still waiting or on its way), or that lands while the field has focus, would
    // rewrite it under the cursor ("25", pause, "000" became 2 500).
    const typing = this.isBrowser && document.activeElement?.id === 'bt-total';
    if (this.totalSeq === this.totalSettledSeq && !typing) this.total.set(b.totalBudget);
    // Rows with a save in flight keep their optimistic state: a full payload
    // (total autosave / resync after another row's failure) landing mid-edit
    // must not roll them back — each pending row's own PUT settle decides it.
    let rows = b.items.map((row) => {
      if (!this.pendingSaves.has(row.id)) return row;
      return this.items().find((i) => i.id === row.id) ?? row;
    });
    // A reorder in flight (or queued) owns the ORDER: this payload predates the
    // move the server is about to apply, so keep the client's arrangement.
    // Rows the client doesn't know yet keep their server order at the end
    // (sort is stable).
    if (this.reorderInFlight || this.pendingOrder) {
      const rank = new Map(this.items().map((i, idx) => [i.id, idx]));
      rows = rows.slice().sort((a, b2) => (rank.get(a.id) ?? rank.size) - (rank.get(b2.id) ?? rank.size));
    }
    this.items.set(rows);
    this.loaded.set(true);
  }

  // Total budget edits apply live (meters react per keystroke) and autosave after a pause.
  private totalSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private totalSavedTimer: ReturnType<typeof setTimeout> | null = null;
  protected readonly totalSaved = signal(false); // brief "saved ✓" confirmation
  /** Keystrokes in the total field, and the latest of them whose save has come back (see apply). */
  private totalSeq = 0;
  private totalSettledSeq = 0;

  protected onTotalInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Math.max(0, Number(raw) || 0);
    this.total.set(value); // summary meters update immediately
    this.totalSaved.set(false);
    this.totalSeq++;
    if (this.totalSaveTimer) clearTimeout(this.totalSaveTimer);
    this.totalSaveTimer = setTimeout(() => this.persistTotal(value), 700);
  }

  private persistTotal(value: number | null): void {
    this.totalSaveTimer = null;
    const seq = this.totalSeq;
    // Estimates follow the total live — the server updates only rows the couple hasn't
    // hand-edited; tuned rows keep their numbers (the reset button is the explicit path).
    this.budgetSvc.updateTotal(value, true).subscribe({
      next: (b) => {
        this.totalSettledSeq = Math.max(this.totalSettledSeq, seq);
        this.apply(b);
        this.totalSaved.set(true);
        if (this.totalSavedTimer) clearTimeout(this.totalSavedTimer);
        this.totalSavedTimer = setTimeout(() => this.totalSaved.set(false), 2500);
      },
      error: () => {
        this.totalSettledSeq = Math.max(this.totalSettledSeq, seq);
        this.toast.error('budgetPage.saveError');
      },
    });
  }

  /** One tap would replace every planned amount typed by hand, so it asks first. */
  protected recalcEstimates(): void {
    void this.confirmSvc
      .confirm({
        title: 'budgetPage.recalcConfirmTitle',
        body: 'budgetPage.recalcConfirmBody',
        confirmLabel: 'budgetPage.recalcConfirmBtn',
        danger: true,
      })
      .then((ok) => {
        if (!ok) return;
        if (this.totalSaveTimer) {
          clearTimeout(this.totalSaveTimer);
          this.totalSaveTimer = null;
        }
        const t = this.total();
        if (t === null) return;
        // It sends the total as typed, so it also stands in for a save that was still waiting.
        const seq = this.totalSeq;
        this.budgetSvc.updateTotal(t, false, true).subscribe({
          next: (b) => {
            this.totalSettledSeq = Math.max(this.totalSettledSeq, seq);
            this.apply(b);
          },
          error: () => {
            this.totalSettledSeq = Math.max(this.totalSettledSeq, seq);
            this.toast.error('budgetPage.saveError');
          },
        });
      });
  }

  // In-flight PUT count per row — only the LAST response may replace the optimistic row,
  // otherwise an earlier response would clobber a newer edit.
  private readonly pendingSaves = new Map<number, number>();

  /**
   * Save one field change. Optimistic: the row updates immediately (so rapid edits build on
   * each other, not on stale snapshots) and the full-row payload is built from current state.
   * On failure we re-fetch the whole budget — the server is the source of truth.
   */
  private patch(
    item: BudgetItem,
    changes: Partial<BudgetItemUpdate>,
    vendorRef?: BudgetVendorRef | null,
  ): void {
    const id = item.id;
    const current = this.items().find((i) => i.id === id) ?? item;

    const payload: BudgetItemUpdate = {
      name: current.name,
      vendorId: current.vendor?.id ?? null,
      merchantName: current.merchantName,
      estimate: current.estimate,
      actualCost: current.actualCost,
      note: current.note,
      reminderDate: current.reminderDate,
      ...changes,
    };

    // Scalar fields map 1:1 onto the row; the vendor ref (not derivable from vendorId
    // alone) is supplied by callers that change the link.
    const { vendorId: _vendorId, ...scalar } = changes;
    const optimistic = {
      ...current,
      ...scalar,
      ...(vendorRef !== undefined ? { vendor: vendorRef } : {}),
    } as BudgetItem;
    this.items.update((list) => list.map((i) => (i.id === id ? optimistic : i)));
    // A vendor link changed (linked, unlinked, or swapped) — the shared "already
    // in your list" state (vendor cards, profile "Add to my list") is now stale.
    if (vendorRef !== undefined) this.budgetVendors.reload();

    this.pendingSaves.set(id, (this.pendingSaves.get(id) ?? 0) + 1);
    this.budgetSvc.updateItem(id, payload).subscribe({
      next: (updated) => {
        const left = (this.pendingSaves.get(id) ?? 1) - 1;
        if (left <= 0) {
          this.pendingSaves.delete(id);
          this.items.update((list) => list.map((i) => (i.id === id ? updated : i)));
        } else {
          this.pendingSaves.set(id, left);
        }
      },
      error: () => {
        // Decrement symmetrically with the next path — dropping the whole
        // counter would strip a still-in-flight second PUT of its protection
        // against the resync below.
        const left = (this.pendingSaves.get(id) ?? 1) - 1;
        if (left <= 0) this.pendingSaves.delete(id);
        else this.pendingSaves.set(id, left);
        this.toast.error('budgetPage.saveError');
        this.resync();
      },
    });
  }

  /** Reload the budget after a failed save so the UI matches the server again. */
  private resync(): void {
    this.budgetSvc.get().subscribe({
      next: (b) => this.apply(b),
      error: () => {},
    });
  }

  protected commitName(item: BudgetItem, event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();
    if (!value) {
      input.value = item.name; // empty name is invalid — restore what's saved
      return;
    }
    if (value === item.name) return;
    this.patch(item, { name: value });
  }

  protected commitMoney(item: BudgetItem, field: EditableMoney, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Math.max(0, Number(raw) || 0);
    if (value === item[field]) return;
    this.patch(item, { [field]: value });
  }

  protected commitReminder(item: BudgetItem, event: Event): void {
    const value = (event.target as HTMLInputElement).value || null;
    if (value === item.reminderDate) return;
    this.patch(item, { reminderDate: value });
  }

  protected commitNote(item: BudgetItem, textarea: HTMLTextAreaElement): void {
    const value = textarea.value.trim() || null;
    if (value === item.note) return;
    this.patch(item, { note: value });
  }

  /** A row carries amounts + note + reminder + vendor link — confirm before losing it. */
  protected askRemove(item: BudgetItem): void {
    void this.confirmSvc
      .confirm({
        title: 'budgetPage.deleteItem',
        detail: item.name,
        body: 'budgetPage.deleteConfirm',
        confirmLabel: 'budgetPage.delete',
        danger: true,
      })
      .then((ok) => {
        if (!ok) return;
        this.budgetSvc.removeItem(item.id).subscribe({
          next: () => {
            this.items.update((list) => list.filter((i) => i.id !== item.id));
            if (this.drawer()?.id === item.id) this.drawer.set(null);
            if (this.modalId() === item.id) this.closeModal();
            this.toast.success('budgetPage.deletedToast');
            if (item.vendor) this.budgetVendors.reload();
          },
          error: () => this.toast.error('budgetPage.saveError'),
        });
      });
  }

  // ---- row detail popup ----

  /** Open the popup when the click landed on the row itself, not on one of its controls. */
  protected openRow(item: BudgetItem, event: Event): void {
    const target = event.target as HTMLElement;
    if (target.closest('input, button, a, select, textarea, label, .brow__grip')) return;
    this.rowTrigger = event.currentTarget as HTMLElement; // focus returns here on close
    this.drawer.set(null);
    this.modalId.set(item.id);
  }

  protected closeModal(): void {
    this.modalId.set(null);
    this.drawer.set(null);
  }

  protected onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeModal();
  }

  /** Keep Tab cycling inside the open popup (aria-modal contract). */
  protected onModalKeydown(event: KeyboardEvent): void {
    trapTabKey(event.currentTarget as HTMLElement, event);
  }

  protected onEscape(): void {
    // While the shared confirm dialog is open, that Esc belongs to it alone —
    // the row popup underneath must survive until its own, later Esc.
    if (this.confirmSvc.request() !== null) return;
    if (this.modalId() !== null) this.closeModal();
    else this.drawer.set(null);
  }

  protected addItem(
    name: HTMLInputElement,
    category: HTMLSelectElement,
    estimate: HTMLInputElement,
  ): void {
    const title = name.value.trim();
    if (!title || this.addBusy()) return;
    this.addBusy.set(true);
    this.budgetSvc
      .addItem({
        name: title,
        categorySlug: category.value || null,
        estimate: estimate.value === '' ? null : Math.max(0, Number(estimate.value) || 0),
      })
      .subscribe({
        next: (item) => {
          this.insertGroupedAndPersist(item);
          name.value = '';
          category.value = '';
          estimate.value = '';
          this.showAdd.set(false);
          this.addBusy.set(false);
        },
        error: () => {
          this.addBusy.set(false);
          this.toast.error('budgetPage.saveError');
        },
      });
  }

  /** Drag-and-drop reorder (pointer + touch). */
  protected drop(event: CdkDragDrop<BudgetItem[]>): void {
    this.reorderRows(event.previousIndex, event.currentIndex);
  }

  /** Keyboard fallback for the drag handle: Arrow Up/Down moves the row one position. */
  protected onGripKeydown(item: BudgetItem, event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault(); // arrows must move the row, not scroll the page
    const from = this.items().findIndex((i) => i.id === item.id);
    if (from === -1) return;
    const to = event.key === 'ArrowUp' ? from - 1 : from + 1;
    if (to < 0 || to >= this.items().length) return;
    this.reorderRows(from, to);
    // Re-render moves the row's DOM node, which drops focus — put it back on the
    // same handle so repeated presses keep walking the row up/down.
    const grip = event.currentTarget as HTMLElement;
    setTimeout(() => {
      if (grip.isConnected) grip.focus();
    });
  }

  /** Shared by drag and keyboard: applies the move, then queues the persist. */
  private reorderRows(from: number, to: number): void {
    if (from === to) return;
    const list = this.items().slice();
    moveItemInArray(list, from, to);
    this.items.set(list);
    this.queueReorder(list.map((i) => i.id));
  }

  /**
   * A freshly-added row lands at the end of the ledger by default — but a second
   * photographer belongs right next to the first, not at the bottom under "Cake".
   * Slot it in after the last existing row of the same category (or at the end for
   * an uncategorized row) and persist that placement, same as a manual drag would.
   */
  private insertGroupedAndPersist(item: BudgetItem): void {
    const rest = this.items().filter((i) => i.id !== item.id);
    let insertAt = rest.length;
    if (item.categorySlug) {
      const lastIdx = rest.map((i) => i.categorySlug).lastIndexOf(item.categorySlug);
      if (lastIdx !== -1) insertAt = lastIdx + 1;
    }
    const list = rest.slice();
    list.splice(insertAt, 0, item);
    this.items.set(list);
    this.queueReorder(list.map((i) => i.id));
  }

  // Reorder PUTs are serialized (same pattern as the dashboard photo grid): at
  // most one in flight; while it runs only the NEWEST pending order is kept, so
  // rapid drags / held arrow keys coalesce and the server can't apply them out
  // of order. A failure only resyncs when nothing newer superseded it.
  private reorderInFlight = false;
  private pendingOrder: number[] | null = null;

  private queueReorder(ids: number[]): void {
    this.pendingOrder = ids;
    if (!this.reorderInFlight) this.sendReorder();
  }

  private sendReorder(): void {
    const ids = this.pendingOrder;
    if (!ids) return;
    this.pendingOrder = null;
    this.reorderInFlight = true;
    this.budgetSvc.reorder(ids).subscribe({
      next: () => this.finishReorder(false),
      error: () => this.finishReorder(true),
    });
  }

  private finishReorder(failed: boolean): void {
    this.reorderInFlight = false;
    if (this.pendingOrder) {
      this.sendReorder(); // a newer order supersedes this outcome either way
      return;
    }
    if (failed) {
      this.toast.error('budgetPage.saveError');
      this.resync();
    }
  }

  // ---- drawers (vendor picker / note+reminder) ----

  protected isDrawerOpen(item: BudgetItem, kind: DrawerKind): boolean {
    const d = this.drawer();
    return d?.id === item.id && d.kind === kind;
  }

  protected toggleDrawer(item: BudgetItem, kind: DrawerKind): void {
    if (this.isDrawerOpen(item, kind)) {
      this.drawer.set(null);
      return;
    }
    this.drawer.set({ id: item.id, kind });
    if (kind === 'vendor') {
      this.loadPicker(item);
      this.focusDrawer('.bpicker__search');
    }
  }

  /** The payments drawer (guided cards): the list, and the form to record one. */
  protected togglePayments(item: BudgetItem): void {
    if (this.isDrawerOpen(item, 'payments')) {
      this.drawer.set(null);
      return;
    }
    this.drawer.set({ id: item.id, kind: 'payments' });
    this.focusDrawer(`#bpay-amount-g-${item.id}`);
  }

  /** From the overview table: open the row's popup at its payments. */
  protected openPayments(item: BudgetItem, event: Event): void {
    this.rowTrigger = (event.currentTarget as HTMLElement).closest('tr') ?? null;
    this.drawer.set(null);
    this.modalFocus = `#bpay-amount-m-${item.id}`;
    this.modalId.set(item.id);
  }

  /** Bell/note share the details drawer: same icon toggles, the other icon switches. */
  protected toggleDetails(item: BudgetItem, src: DetailsTrigger): void {
    const d = this.drawer();
    if (d?.id === item.id && d.kind === 'details' && d.src === src) {
      this.drawer.set(null);
      return;
    }
    this.drawer.set({ id: item.id, kind: 'details', src });
    // Land on the field the icon promised: bell → reminder date, note → textarea.
    this.focusDrawer(src === 'bell' ? `#bd-reminder-${item.id}` : `#bd-note-${item.id}`);
  }

  /** The drawer is a non-modal inline panel — move focus in, no trap/restore needed. */
  private focusDrawer(selector: string): void {
    if (!this.isBrowser) return;
    setTimeout(() =>
      (this.host.nativeElement.querySelector(selector) as HTMLElement | null)?.focus(),
    );
  }

  private loadPicker(item: BudgetItem): void {
    this.pickerQuery.set('');
    this.pickerLoading.set(true);
    this.pickerVendors.set([]);
    this.vendorSvc
      .list(item.categorySlug ? { category: item.categorySlug } : {})
      .subscribe({
        next: (vendors) => {
          // Ignore stale responses if the drawer moved to another row meanwhile.
          if (this.drawer()?.id !== item.id) return;
          this.pickerVendors.set(vendors);
          this.pickerLoading.set(false);
        },
        error: () => this.pickerLoading.set(false),
      });
  }

  protected setPickerQuery(event: Event): void {
    this.pickerQuery.set((event.target as HTMLInputElement).value);
  }

  protected chooseVendor(item: BudgetItem, vendor: Vendor): void {
    const ref: BudgetVendorRef = {
      id: vendor.id,
      name: vendor.name,
      categorySlug: vendor.categorySlug,
      citySlug: vendor.citySlug,
      slug: vendor.slug,
    };
    // The vendor's own name replaces whatever the row was called (its own name, a
    // placeholder category name, "Second photographer", …) — once a vendor is
    // linked, that's what the row is now.
    const changes: Partial<BudgetItemUpdate> = { vendorId: vendor.id, merchantName: null, name: vendor.name };
    // Only fill a blank estimate — an amount the couple already typed (or that came
    // from the percentage split) is theirs to keep; picking a vendor shouldn't erase it.
    // And only from a price for the whole event: one per guest, hour or kg isn't the line's cost.
    if (item.estimate === null) changes.estimate = plannedFromPrice(vendor);
    this.patch(item, changes, ref);
    this.drawer.set(null);
  }

  protected clearVendor(item: BudgetItem): void {
    this.patch(item, { vendorId: null }, null);
  }

  protected saveMerchant(item: BudgetItem, input: HTMLInputElement): void {
    // Empty input clears the merchant — otherwise a typed name could never be removed.
    const value = input.value.trim();
    this.patch(item, { vendorId: null, merchantName: value || null }, null);
    this.drawer.set(null);
  }

  protected isSaved(vendorId: number): boolean {
    return this.wishlist.isSaved(vendorId);
  }

  // ---- reminders ----

  /** 'overdue' | 'soon' (≤14 days) | 'later' | null — drives the bell badge. */
  protected reminderState(item: BudgetItem): 'overdue' | 'soon' | 'later' | null {
    // Paid in full: nothing is due any more, whatever date is still on the line.
    return item.reminderDate && !this.isPaidUp(item) ? reminderStatus(item.reminderDate) : null;
  }

  // ---- row status signals ----

  /** Fully settled: an actual cost exists and the paid amount covers it. */
  protected isPaidUp(item: BudgetItem): boolean {
    return (
      item.actualCost !== null &&
      item.actualCost > 0 &&
      item.paid !== null &&
      item.paid >= item.actualCost
    );
  }

  /** The actual cost has exceeded the estimate (both known). */
  protected isOverEstimate(item: BudgetItem): boolean {
    return item.estimate !== null && item.actualCost !== null && item.actualCost > item.estimate;
  }

  /** One-click "mark paid in full": target is the actual cost, or the estimate before one exists. */
  protected canPayFull(item: BudgetItem): boolean {
    const target = item.actualCost ?? item.estimate;
    return target !== null && target > 0 && (item.paid === null || item.paid < target);
  }

  /** Records the rest as one payment, dated today. */
  protected markPaidFull(item: BudgetItem): void {
    const target = item.actualCost ?? item.estimate;
    if (target === null || target <= 0) return;
    const rest = target - (item.paid ?? 0);
    if (rest <= 0) return;
    // Paid against the planned amount: that amount becomes the agreed price, or the line would
    // never count as settled (isPaidUp and "left to pay" both go by the agreed price). After the
    // payment is in, so the row's save can't come back without it.
    const agree = item.actualCost === null ? () => this.patch(item, { actualCost: target }) : undefined;
    this.recordPayment(item, rest, todayIso(), null, agree);
  }

  // ---- payments (B4): a deposit, instalments, the rest ----

  protected readonly paymentBusy = signal<number | null>(null);
  protected readonly today = todayIso();

  protected leftToPay(item: BudgetItem): number {
    return leftToPay(item);
  }

  protected addPayment(item: BudgetItem, amount: HTMLInputElement, date: HTMLInputElement, note: HTMLInputElement): void {
    const value = Math.round((Number(amount.value) || 0) * 100) / 100;
    if (value <= 0) {
      amount.focus();
      return;
    }
    this.recordPayment(item, value, date.value || todayIso(), note.value.trim() || null, () => {
      amount.value = '';
      note.value = '';
      date.value = todayIso();
    });
  }

  private recordPayment(item: BudgetItem, amount: number, paidOn: string, note: string | null, done?: () => void): void {
    if (this.paymentBusy() !== null) return;
    this.paymentBusy.set(item.id);
    this.budgetSvc.addPayment(item.id, { amount, paidOn, note }).subscribe({
      next: (updated) => {
        this.paymentBusy.set(null);
        this.applyPayments(updated);
        done?.();
        this.toast.success('budgetPage.paymentSaved');
      },
      error: () => {
        this.paymentBusy.set(null);
        this.toast.error('budgetPage.saveError');
      },
    });
  }

  protected askRemovePayment(item: BudgetItem, payment: BudgetPayment): void {
    void this.confirmSvc
      .confirm({
        title: 'budgetPage.paymentDelete',
        detail: `${this.format(payment.amount)} · ${this.date(payment.paidOn)}`,
        confirmLabel: 'budgetPage.delete',
        danger: true,
      })
      .then((ok) => {
        if (!ok) return;
        this.budgetSvc.removePayment(item.id, payment.id).subscribe({
          next: (updated) => this.applyPayments(updated),
          error: () => this.toast.error('budgetPage.saveError'),
        });
      });
  }

  /** Only the payment fields: a field edit still in flight on the same line keeps its own state. */
  private applyPayments(updated: BudgetItem): void {
    this.items.update((list) =>
      list.map((i) => (i.id === updated.id ? { ...i, paid: updated.paid, payments: updated.payments } : i)),
    );
  }

  protected date(iso: string | null): string {
    return formatDate(iso, this.lang.current(), 'medium');
  }

  // =============================== guest estimator ===============================

  protected setEstTotal(event: Event): void {
    const v = Math.max(0, Number((event.target as HTMLInputElement).value) || 0);
    this.estTouched = true;
    this.estTotal.set(v);
    this.estAmounts.set(suggestedAllocation(v));
  }

  protected setEstAmount(i: number, event: Event): void {
    const v = Math.max(0, Number((event.target as HTMLInputElement).value) || 0);
    const next = this.estAmounts().slice();
    next[i] = v;
    this.estTouched = true;
    this.estAmounts.set(next);
  }

  protected resetEst(): void {
    this.estAmounts.set(suggestedAllocation(this.estTotal()));
  }

  protected estShare(i: number): number {
    const t = this.estTotal();
    return t > 0 ? (this.estAmounts()[i] / t) * 100 : 0;
  }

  protected estSharePct(i: number): number {
    return Math.round(this.estShare(i));
  }

  /** Guest → signup handoff: the total they've already entered must survive registration.
   *  The example the page opens with (30 000 ₾) is not theirs, so an untouched estimator saves nothing. */
  protected goSignupWithDraft(): void {
    if (this.estTouched) saveGuestBudgetDraft(this.estTotal(), this.estAmounts());
    void this.router.navigateByUrl('/signup');
  }

  // =============================== shared ===============================

  protected abs(n: number): number {
    return Math.abs(n);
  }

  protected format(n: number | null): string {
    return formatGel(n, this.lang.current());
  }

  /** `format` for the sums that count to their new value (core/count-up.directive.ts). */
  protected readonly money = (n: number): string => this.format(n);
  protected readonly percent = (n: number): string => `${n}%`;

  /** Width (0–100) of a summary meter bar relative to the total budget. */
  protected meterPct(value: number): number {
    const t = this.total();
    if (t === null || t <= 0) return 0;
    return Math.min(100, (value / t) * 100);
  }

  private sum(field: MoneyField): number {
    return this.items().reduce((acc, i) => acc + (i[field] ?? 0), 0);
  }
}
