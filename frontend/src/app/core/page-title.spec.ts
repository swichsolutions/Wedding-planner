import { describe, expect, it } from 'vitest';

import { TITLE_MAX_WIDTH_PX, fitTitle, seoTitle, titleWidth } from './page-title';

describe('titleWidth', () => {
  it('counts a Georgian letter as wider than a Latin one', () => {
    expect(titleWidth('ქორწილი')).toBeGreaterThan(titleWidth('wedding'));
  });

  it('lands near what the checker measured for the live titles (2026-12-07)', () => {
    // 618 px and 823 px in the report; the estimate may run a little over, never under
    const schedules = titleWidth('ქორწილის დღის განრიგი – 3 მაგალითი | WeddingPlanner');
    expect(schedules).toBeGreaterThanOrEqual(610);
    expect(schedules).toBeLessThanOrEqual(640);
    const home = titleWidth('ქორწილის დაგეგმვა – დაგეგმე შენი ოცნების ქორწილი | WeddingPlanner');
    expect(home).toBeGreaterThanOrEqual(820);
    expect(home).toBeLessThanOrEqual(850);
  });
});

describe('seoTitle', () => {
  it('appends the brand when the whole fits', () => {
    expect(seoTitle('ქორწილის ბიუჯეტი', 'WeddingPlanner')).toBe(
      'ქორწილის ბიუჯეტი | WeddingPlanner',
    );
  });

  it('leaves the brand off when it would push the title past the width', () => {
    const main = 'ქორწილის დაგეგმვა – დაგეგმე შენი ოცნების ქორწილი';
    expect(seoTitle(main, 'WeddingPlanner')).toBe(main);
    expect(
      titleWidth(seoTitle('ქორწილის დღის განრიგი – 3 მაგალითი', 'WeddingPlanner')),
    ).toBeLessThanOrEqual(TITLE_MAX_WIDTH_PX);
  });

  it('trims and copes with no brand', () => {
    expect(seoTitle('  ბლოგი ', '')).toBe('ბლოგი');
  });
});

describe('fitTitle', () => {
  it('takes the richest candidate that fits', () => {
    const rich = 'საქორწილო ფოტოგრაფები თბილისში – 3 ვარიანტი, 200 ₾-დან';
    const price = 'საქორწილო ფოტოგრაფები თბილისში – 200 ₾-დან';
    expect(fitTitle([rich, price, 'საქორწილო ფოტოგრაფები თბილისში'])).toBe(price);
  });

  it('falls back to the last candidate when nothing fits', () => {
    const name = 'ძალიან გრძელი სახელი ძალიან გრძელი სახელი ძალიან გრძელი სახელი';
    expect(fitTitle([`${name} – სივრცე თბილისში`, name])).toBe(name);
  });
});
