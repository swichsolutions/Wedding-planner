import { describe, expect, it } from 'vitest';

import { cityDisplayEn, cityKa, cityLocativeKa } from './city-name';

describe('cityLocativeKa (Georgian locative for city names)', () => {
  it('drops a final ი before appending ში', () => {
    expect(cityLocativeKa('თბილისი')).toBe('თბილისში');
    expect(cityLocativeKa('ბათუმი')).toBe('ბათუმში');
    expect(cityLocativeKa('ქუთაისი')).toBe('ქუთაისში');
    expect(cityLocativeKa('რუსთავი')).toBe('რუსთავში');
  });

  it('appends ში directly when the name does not end in ი', () => {
    expect(cityLocativeKa('მცხეთა')).toBe('მცხეთაში');
  });

  it('tolerates whitespace and empty input', () => {
    expect(cityLocativeKa(' თელავი ')).toBe('თელავში');
    expect(cityLocativeKa('')).toBe('');
  });

  it('puts the ending after a hyphen on a name left in Latin letters', () => {
    // (one profile's link read „ფლორისტები Tbilisiში", 2026-12-11)
    expect(cityLocativeKa('Kojori')).toBe('Kojori-ში');
    expect(cityLocativeKa('Tbilisi')).toBe('Tbilisi-ში');
  });
});

// A business types its city itself, and some type it in Latin letters.
describe('cityKa (a city in Georgian letters)', () => {
  it('writes a town we know in Georgian when it was typed in Latin', () => {
    expect(cityKa('Tbilisi', 'tbilisi')).toBe('თბილისი');
    expect(cityKa(' BATUMI ', 'batumi')).toBe('ბათუმი');
    expect(cityKa('Qutaisi', 'qutaisi')).toBe('ქუთაისი');
    expect(cityKa('Tbilisi', 'city-23')).toBe('თბილისი'); // a slug that names no town
    expect(cityLocativeKa(cityKa('Tbilisi', 'tbilisi'))).toBe('თბილისში');
  });

  it('leaves a name with Georgian letters as the business typed it', () => {
    expect(cityKa('თბილისი', 'tbilisi')).toBe('თბილისი');
    expect(cityKa('თბილისი, ვაკე', 'tbilisi-vake')).toBe('თბილისი, ვაკე');
    expect(cityKa('სოფელი თოხლიაური', 'sopeli-tokhliauri')).toBe('სოფელი თოხლიაური');
  });

  it('leaves a town it does not know as typed, and an empty name empty', () => {
    expect(cityKa('Kojori', 'kojori')).toBe('Kojori');
    expect(cityKa('', '')).toBe('');
  });
});

describe('cityDisplayEn (Latin slug → display name)', () => {
  it('capitalizes single-word slugs', () => {
    expect(cityDisplayEn('tbilisi')).toBe('Tbilisi');
    expect(cityDisplayEn('kutaisi')).toBe('Kutaisi');
  });

  it('turns hyphens into spaces with per-word capitals', () => {
    expect(cityDisplayEn('didi-dighomi')).toBe('Didi Dighomi');
  });
});
