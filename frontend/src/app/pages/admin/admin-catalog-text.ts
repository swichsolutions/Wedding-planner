import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, of } from 'rxjs';

import {
  AdminCatalogText as AdminCatalogTextPage,
  AdminCatalogTextRow,
  AdminCatalogTextService,
  SaveCatalogText,
} from '../../core/admin-catalog-text.service';
import { CatalogFaq, CatalogTextScope } from '../../core/catalog-text.models';
import { CATEGORIES, GROUPS, GROUP_SLUGS, categoryKey } from '../../core/catalog';
import { ConfirmService } from '../../core/confirm.service';
import { formatDate } from '../../core/dates';
import { renderMarkdown } from '../../core/markdown';
import { ToastService } from '../../core/toast.service';
import { Pairing, VendorService } from '../../core/vendor.service';
import { LanguageService } from '../../i18n/language.service';

/** One catalog page the admin can write for, with what is written so far. */
interface PageEntry {
  scope: CatalogTextScope;
  key: string;
  label: string;
  row: AdminCatalogTextRow | null;
}

const ERROR_CODES = ['invalid_key', 'invalid_faq', 'invalid_scope'];

/**
 * „კატალოგის ტექსტები": the editor of the catalog pages' own text (an intro, questions and answers,
 * the title and description for search engines), one row per page. The list is every page that
 * can carry a text, in the catalog's order, marked with what is written: the ten groups, the
 * categories, and the category×city pages that have businesses. SEO round of 2026-12-08: until
 * then all 39 catalog pages opened with one shared sentence.
 */
@Component({
  selector: 'app-admin-catalog-text',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './admin-catalog-text.html',
  styleUrls: ['./admin-content.scss', './admin-catalog-text.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCatalogText {
  private readonly api = inject(AdminCatalogTextService);
  private readonly vendorService = inject(VendorService);
  private readonly fb = inject(FormBuilder);
  private readonly t = inject(TranslateService);
  private readonly lang = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  // ---- list ----
  protected readonly rows = signal<AdminCatalogTextRow[]>([]);
  protected readonly pairings = signal<Pairing[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);

  /** Every page that can carry a text, by kind, in the catalog's order. */
  protected readonly sections = computed<{ title: string; entries: PageEntry[] }[]>(() => {
    void this.lang.current();
    const written = new Map(this.rows().map((r) => [`${r.scope}:${r.key}`, r]));
    const entry = (scope: CatalogTextScope, key: string, label: string): PageEntry => ({
      scope,
      key,
      label,
      row: written.get(`${scope}:${key}`) ?? null,
    });
    const plural = (slug: string): string =>
      this.t.instant(categoryKey(slug).replace('category.', 'categoryPlural.'));
    return [
      {
        title: this.t.instant('adminCatalogText.groups'),
        entries: GROUPS.map((g) =>
          entry('group', GROUP_SLUGS[g], this.t.instant(`catalog.groups.${g}`)),
        ),
      },
      {
        title: this.t.instant('adminCatalogText.categories'),
        entries: CATEGORIES.map((c) => entry('category', c.slug, plural(c.slug))),
      },
      {
        title: this.t.instant('adminCatalogText.cities'),
        entries: this.pairings().map((p) =>
          entry(
            'category-city',
            `${p.categorySlug}/${p.citySlug}`,
            `${plural(p.categorySlug)} · ${p.city} (${p.count})`,
          ),
        ),
      },
    ];
  });

  // ---- editor ----
  protected readonly editing = signal(false);
  /** The page being written for. */
  protected readonly page = signal<PageEntry | null>(null);
  /** The saved text, null while there is none yet. */
  protected readonly current = signal<AdminCatalogTextPage | null>(null);
  protected readonly saving = signal(false);
  /** i18n key of the last save error, or null. */
  protected readonly errorKey = signal<string | null>(null);
  protected readonly previewKa = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    introKa: ['', Validators.maxLength(6000)],
    introEn: ['', Validators.maxLength(6000)],
    seoTitleKa: ['', Validators.maxLength(120)],
    seoTitleEn: ['', Validators.maxLength(120)],
    metaDescriptionKa: ['', Validators.maxLength(320)],
    metaDescriptionEn: ['', Validators.maxLength(320)],
    faqs: this.fb.array<FormGroup>([]),
  });

  constructor() {
    if (this.isBrowser) this.load();
  }

  protected get faqs(): FormArray<FormGroup> {
    return this.form.controls.faqs;
  }

  // ---------------------------------------------------------------- list

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.api.list().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
    // the city pages are the pairings the catalog has; without them the first two kinds still list
    this.vendorService
      .pairings()
      .pipe(catchError(() => of([] as Pairing[])))
      .subscribe((pairs) => this.pairings.set(pairs));
  }

  protected formatDate(iso: string | null): string {
    return formatDate(iso, this.lang.current(), 'medium');
  }

  protected open(entry: PageEntry): void {
    this.page.set(entry);
    this.errorKey.set(null);
    this.previewKa.set(false);
    if (!entry.row) {
      this.fill(null);
      this.editing.set(true);
      return;
    }
    this.api.get(entry.row.id).subscribe({
      next: (text) => {
        this.fill(text);
        this.editing.set(true);
      },
      error: () => this.toast.error('adminCatalogText.errors.generic'),
    });
  }

  protected back(): void {
    this.editing.set(false);
    this.page.set(null);
  }

  /** The admin page asks this before it leaves the tab: unsaved edits would be lost. */
  async confirmDiscard(): Promise<boolean> {
    if (!this.editing() || !this.form.dirty) return true;
    return this.confirm.confirm({
      title: 'adminCatalogText.discardTitle',
      body: 'adminCatalogText.discardBody',
      confirmLabel: 'adminCatalogText.discard',
      danger: true,
    });
  }

  // ---------------------------------------------------------------- save / delete

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorKey.set(null);
    this.api.save(this.toSave()).subscribe({
      next: (text) => {
        this.saving.set(false);
        this.fill(text);
        this.toast.success('adminCatalogText.saved');
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const code = (err.error as { code?: string } | null)?.code;
        this.errorKey.set(
          code && ERROR_CODES.includes(code)
            ? `adminCatalogText.errors.${code}`
            : 'adminCatalogText.errors.generic',
        );
      },
    });
  }

  protected async remove(): Promise<void> {
    const text = this.current();
    const page = this.page();
    if (!text || !page) return;
    const ok = await this.confirm.confirm({
      title: 'adminCatalogText.deleteTitle',
      detail: page.label,
      body: 'adminCatalogText.deleteBody',
      confirmLabel: 'adminCatalogText.delete',
      danger: true,
    });
    if (!ok) return;
    this.api.delete(text.id).subscribe({
      next: () => {
        this.toast.success('adminCatalogText.deleted');
        this.form.markAsPristine();
        this.back();
        this.load();
      },
      error: () => this.toast.error('adminCatalogText.errors.generic'),
    });
  }

  // ---------------------------------------------------------------- questions

  protected addFaq(faq?: CatalogFaq): void {
    this.faqs.push(
      this.fb.nonNullable.group({
        questionKa: [faq?.questionKa ?? '', [Validators.required, Validators.maxLength(300)]],
        answerKa: [faq?.answerKa ?? '', [Validators.required, Validators.maxLength(2000)]],
        questionEn: [faq?.questionEn ?? '', Validators.maxLength(300)],
        answerEn: [faq?.answerEn ?? '', Validators.maxLength(2000)],
      }),
    );
    if (!faq) this.form.markAsDirty();
  }

  protected removeFaq(i: number): void {
    this.faqs.removeAt(i);
    this.form.markAsDirty();
  }

  protected moveFaq(i: number, by: -1 | 1): void {
    const j = i + by;
    if (j < 0 || j >= this.faqs.length) return;
    const ctrl = this.faqs.at(i);
    this.faqs.removeAt(i);
    this.faqs.insert(j, ctrl);
    this.form.markAsDirty();
  }

  protected preview(): string {
    return renderMarkdown(this.form.controls.introKa.value);
  }

  // ---------------------------------------------------------------- form <-> api

  private fill(text: AdminCatalogTextPage | null): void {
    this.current.set(text);
    this.faqs.clear();
    this.form.reset(
      {
        introKa: text?.introKa ?? '',
        introEn: text?.introEn ?? '',
        seoTitleKa: text?.seoTitleKa ?? '',
        seoTitleEn: text?.seoTitleEn ?? '',
        metaDescriptionKa: text?.metaDescriptionKa ?? '',
        metaDescriptionEn: text?.metaDescriptionEn ?? '',
      },
      { emitEvent: false },
    );
    (text?.faqs ?? []).forEach((f) => this.addFaq(f));
    this.form.markAsPristine();
  }

  private toSave(): SaveCatalogText {
    const page = this.page()!;
    const v = this.form.getRawValue();
    const opt = (s: string): string | null => (s.trim() ? s.trim() : null);
    return {
      scope: page.scope,
      key: page.key,
      introKa: opt(v.introKa),
      introEn: opt(v.introEn),
      seoTitleKa: opt(v.seoTitleKa),
      seoTitleEn: opt(v.seoTitleEn),
      metaDescriptionKa: opt(v.metaDescriptionKa),
      metaDescriptionEn: opt(v.metaDescriptionEn),
      faqs: this.faqs.controls.map((g) => {
        const f = g.getRawValue() as Record<
          'questionKa' | 'answerKa' | 'questionEn' | 'answerEn',
          string
        >;
        return {
          questionKa: f.questionKa.trim(),
          answerKa: f.answerKa.trim(),
          questionEn: opt(f.questionEn),
          answerEn: opt(f.answerEn),
        };
      }),
    };
  }
}
