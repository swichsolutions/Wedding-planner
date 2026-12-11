// City display forms for the category×city landing surfaces (H1s, meta, back-links).

const GEORGIAN = /[ა-ჿ]/;

/** A name written in Georgian letters (at least one of them). */
export function isGeorgian(name: string): boolean {
  return GEORGIAN.test(name);
}

/**
 * Georgian towns by the slug a name typed in Latin letters gets (the API's Slugs.From lowercases
 * it). The same towns the API knows a region for (CatalogRules.CityRegions), with the second
 * spellings it lists.
 */
const TOWNS_KA: Record<string, string> = {
  tbilisi: 'თბილისი',
  batumi: 'ბათუმი',
  kobuleti: 'ქობულეთი',
  qobuleti: 'ქობულეთი',
  kutaisi: 'ქუთაისი',
  qutaisi: 'ქუთაისი',
  zestaponi: 'ზესტაფონი',
  tskaltubo: 'წყალტუბო',
  tsqaltubo: 'წყალტუბო',
  telavi: 'თელავი',
  sighnaghi: 'სიღნაღი',
  signagi: 'სიღნაღი',
  kvareli: 'ყვარელი',
  qvareli: 'ყვარელი',
  gurjaani: 'გურჯაანი',
  lagodekhi: 'ლაგოდეხი',
  sagarejo: 'საგარეჯო',
  tsinandali: 'წინანდალი',
  mtskheta: 'მცხეთა',
  dusheti: 'დუშეთი',
  gudauri: 'გუდაური',
  stepantsminda: 'სტეფანწმინდა',
  kazbegi: 'ყაზბეგი',
  qazbegi: 'ყაზბეგი',
  rustavi: 'რუსთავი',
  marneuli: 'მარნეული',
  bolnisi: 'ბოლნისი',
  gori: 'გორი',
  khashuri: 'ხაშური',
  akhaltsikhe: 'ახალციხე',
  borjomi: 'ბორჯომი',
  bakuriani: 'ბაკურიანი',
  zugdidi: 'ზუგდიდი',
  poti: 'ფოთი',
  mestia: 'მესტია',
  ozurgeti: 'ოზურგეთი',
  ambrolauri: 'ამბროლაური',
  oni: 'ონი',
};

/**
 * A city's name in Georgian letters. A business types its city itself, and some type it in
 * Latin: one profile's link read „ფლორისტები Tbilisiში" (2026-12-11). A name with Georgian
 * letters stays as typed; one without becomes the town its slug names when we know that town
 * (or the town the typed name itself spells, for a record whose slug is the "city-<id>" kind),
 * and stays as typed when we don't.
 */
export function cityKa(name: string, slug: string): string {
  const typed = (name ?? '').trim();
  if (!typed || isGeorgian(typed)) return typed;
  return TOWNS_KA[slug] ?? TOWNS_KA[typed.toLowerCase()] ?? typed;
}

/**
 * Georgian locative ("in X"): names ending in "ი" drop it before "ში"
 * (თბილისი → თბილისში, ბათუმი → ბათუმში); anything else takes a plain "ში"
 * suffix (მცხეთა → მცხეთაში). Covers Georgian city names; not a general
 * grammar engine. A name that ends in a Latin letter takes the ending after a
 * hyphen, as Georgian writes it on a foreign word (Kojori → Kojori-ში).
 */
export function cityLocativeKa(name: string): string {
  // (a name typed with a full stop or comma at its end: "სოფელი თოხლიაური." is a live one)
  const trimmed = name.trim().replace(/[\s.,;:!?]+$/, '');
  if (!trimmed) return trimmed;
  if (/[a-z]$/i.test(trimmed)) return `${trimmed}-ში`;
  return (trimmed.endsWith('ი') ? trimmed.slice(0, -1) : trimmed) + 'ში';
}

/** English display from the Latin city slug: "tbilisi" → "Tbilisi", "didi-dighomi" → "Didi Dighomi". */
export function cityDisplayEn(slug: string): string {
  return slug
    .split('-')
    .filter((part) => part.length > 0)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}
