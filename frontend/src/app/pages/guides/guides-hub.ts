import { Component, DOCUMENT, DestroyRef, RESPONSE_INIT, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { seoTitle } from '../../core/page-title';
import { ContentCard } from '../../components/content-card/content-card';
import { AuthService } from '../../core/auth.service';
import { ContentApiService } from '../../core/content-api.service';
import { ContentSummary, GUIDES_PATH, KIND_SECTION } from '../../core/content.models';
import { breadcrumbList, removeJsonLd, setJsonLd, webPage } from '../../core/structured-data';
import { LanguageService } from '../../i18n/language.service';

const JSON_LD_ID = 'hub-jsonld';

/**
 * /rchevebi — „რჩევები და იდეები" hub (guide §5): a short intro, then a few items from each
 * section with a link to the full list. A section with nothing published stays hidden
 * (real weddings appear only once real stories exist); an empty hub is kept out of search.
 */
@Component({
  selector: 'app-guides-hub',
  imports: [RouterLink, TranslatePipe, ContentCard],
  host: { class: 'theme-brand' },
  templateUrl: './guides-hub.html',
  styleUrl: './guides.scss',
})
export class GuidesHub {
  private readonly auth = inject(AuthService);
  private readonly meta = inject(Meta);
  private readonly t = inject(TranslateService);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  /** Each section's full list. */
  protected readonly sections = KIND_SECTION;

  protected readonly articles = signal<ContentSummary[]>([]);
  protected readonly ideas = signal<ContentSummary[]>([]);
  protected readonly stories = signal<ContentSummary[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly empty = computed(
    () => this.loaded() && !this.articles().length && !this.ideas().length && !this.stories().length,
  );

  /** Guide §5: the intro leads to registration; signed-in couples go to their plan instead. */
  protected readonly cta = computed(() =>
    this.auth.isAuthenticated() ? { link: '/planning', key: 'nav.myPlan' } : { link: '/signup', key: 'nav.start' },
  );

  constructor() {
    const name = this.t.instant('guides.hubTitle');
    const description = this.t.instant('guides.hubMeta');
    // the search title says whose advice it is („ქორწილის რჩევები", 2026-11-16); the heading stays
    inject(Title).setTitle(seoTitle(this.t.instant('guides.hubSeoTitle'), this.t.instant('brand.name')));
    this.meta.updateTag({ name: 'description', content: description });
    const doc = inject(DOCUMENT);
    const lang = inject(LanguageService).current();
    inject(DestroyRef).onDestroy(() => removeJsonLd(doc, JSON_LD_ID));

    const api = inject(ContentApiService);
    let errors = 0;
    const safe = (o: Observable<ContentSummary[]>) =>
      o.pipe(catchError(() => (errors++, of([] as ContentSummary[]))));
    forkJoin([
      safe(api.list('article', undefined, 3)),
      safe(api.list('inspiration', undefined, 4)),
      safe(api.list('real-wedding', undefined, 3)),
    ]).subscribe(([a, i, s]) => {
      this.articles.set(a);
      this.ideas.set(i);
      this.stories.set(s);
      this.loaded.set(true);
      this.failed.set(errors === 3);
      if (errors === 3 && this.responseInit) this.responseInit.status = 503;
      // Nothing published yet → a thin page: keep it out of the index until there is.
      if (this.failed() || this.empty()) {
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
      } else {
        this.meta.removeTag('name="robots"');
        setJsonLd(doc, JSON_LD_ID, [
          webPage('CollectionPage', { name, description, path: GUIDES_PATH, lang }),
          breadcrumbList([
            { name: this.t.instant('nav.home'), path: '/' },
            { name, path: GUIDES_PATH },
          ]),
        ]);
      }
    });
  }
}
