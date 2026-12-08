// The catalog pages' editorial text, written in the admin panel (CatalogText on the API): an intro
// under the heading, a few questions and answers, and the page's own title and description for
// search engines. Georgian is the page's language; the English fields are optional.

/** Which catalog page a text belongs to; the key names the page (the API's CatalogTextScope). */
export type CatalogTextScope = 'group' | 'category' | 'category-city' | 'city';

export interface CatalogFaq {
  questionKa: string;
  answerKa: string;
  questionEn: string | null;
  answerEn: string | null;
}

export interface CatalogText {
  scope: CatalogTextScope;
  /** A group's address segment, a category slug, "category/city", or a city slug. */
  key: string;
  /** Markdown. */
  introKa: string | null;
  introEn: string | null;
  seoTitleKa: string | null;
  seoTitleEn: string | null;
  metaDescriptionKa: string | null;
  metaDescriptionEn: string | null;
  faqs: CatalogFaq[];
  updatedAt: string;
}

/** A question and its answer in the page's language, ready to show. */
export interface FaqItem {
  q: string;
  a: string;
}
