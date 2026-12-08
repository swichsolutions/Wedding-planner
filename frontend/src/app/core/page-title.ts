import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { TranslateService } from '@ngx-translate/core';

/**
 * How wide a title may draw before Google cuts it short in its results (about 600 px on a
 * desktop; 580 is what the checkers count). Georgian letters are wide: at Google's title size one
 * is about 15.5 px, a Latin letter 9.5, so a Georgian title holds some 37 letters, 26 beside the
 * brand. (SEO round of 2026-12-08: 34 titles were cut, the home page's at 823 px.)
 */
export const TITLE_MAX_WIDTH_PX = 580;

const GEORGIAN = /[\u10A0-\u10FF\u2D00-\u2D2F]/;

/** The width Google would draw `text` at in its results, in px, estimated letter by letter. */
export function titleWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') width += 5.5;
    else if (GEORGIAN.test(ch)) width += 15.5;
    else if (/[0-9]/.test(ch)) width += 11;
    else if (/[|\u2013\u2014\-]/.test(ch)) width += 8;
    else if (ch.charCodeAt(0) < 128) width += 9.5;
    else width += 12;
  }
  return Math.round(width);
}

/**
 * `main | brand` when the whole fits Google's width, else `main` alone: Google shows the site's
 * name on a line of its own anyway, so a cut title loses words while a bare one loses nothing.
 */
export function seoTitle(main: string, brand: string): string {
  const text = main.trim();
  if (!brand) return text;
  const withBrand = `${text} | ${brand}`;
  return titleWidth(withBrand) <= TITLE_MAX_WIDTH_PX ? withBrand : text;
}

/**
 * The first of `candidates` (richest first) that fits Google's width on its own, or the last one
 * when none does (a long vendor name is the vendor's own). The brand is seoTitle's business.
 */
export function fitTitle(candidates: string[]): string {
  const fits = candidates.find((c) => titleWidth(c.trim()) <= TITLE_MAX_WIDTH_PX);
  return (fits ?? candidates[candidates.length - 1]).trim();
}

/**
 * Sets the tab title to "<the key's text> | <brand>" (the brand only where it fits, see seoTitle)
 * and writes it again whenever the language changes. For pages the language switch leaves open
 * because they hold a half-filled form (see App.redrawPublicPage): nothing reopens them, so their
 * title has to follow on its own. Call from a constructor.
 */
export function pageTitle(key: string): void {
  const t = inject(TranslateService);
  const title = inject(Title);
  const set = () => title.setTitle(seoTitle(t.instant(key), t.instant('brand.name')));
  set();
  t.onLangChange.pipe(takeUntilDestroyed()).subscribe(set);
}
