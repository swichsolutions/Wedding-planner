import { describe, expect, it } from 'vitest';

import { phoneHref, phoneMasked, phoneText } from './phone';

describe('a phone number on the call button', () => {
  it('shows a Georgian mobile in groups, however it was typed', () => {
    for (const typed of [
      '599123456',
      '599 12 34 56',
      '599-12-34-56',
      '+995599123456',
      '+995 599 12 34 56',
      '995 599 123456',
      '00995 599 12 34 56',
      '  (599) 12-34-56 ',
    ]) {
      expect(phoneText(typed), typed).toBe('599 12 34 56');
      expect(phoneHref(typed), typed).toBe('tel:+995599123456');
    }
  });

  it('shows landlines the way they are dialled inside the country', () => {
    expect(phoneText('+995 32 2 12 34 56')).toBe('032 2 12 34 56');
    expect(phoneText('0322123456')).toBe('032 2 12 34 56');
    expect(phoneHref('032 2 12 34 56')).toBe('tel:+995322123456');
    expect(phoneText('0422 27 12 34')).toBe('0422 27 12 34');
    expect(phoneHref('0422 27 12 34')).toBe('tel:+995422271234');
  });

  it('leaves what it does not know as typed, only tidied', () => {
    // another country
    expect(phoneText('+44 20  7946 0958')).toBe('+44 20 7946 0958');
    expect(phoneHref('+44 20 7946 0958')).toBe('tel:+442079460958');
    // too short, too long
    expect(phoneText('59912345')).toBe('59912345');
    expect(phoneText('59912345678')).toBe('59912345678');
    expect(phoneText('599123456789012')).toBe('599123456789012');
    // two numbers in one field: reshaping would glue them into one nobody can call
    expect(phoneText('599 12 34 56 / 577 65 43 21')).toBe('599 12 34 56 / 577 65 43 21');
    // nine digits that are no Georgian number
    expect(phoneText('123456789')).toBe('123456789');
  });

  it('gives nothing for nothing', () => {
    expect(phoneText('')).toBe('');
    expect(phoneText(null)).toBe('');
    expect(phoneHref(undefined)).toBe('');
    expect(phoneMasked('')).toBeNull();
    expect(phoneMasked(null)).toBeNull();
  });

  it('hides the last four digits of a number it knows, in the same groups', () => {
    expect(phoneMasked('+995599123456')).toBe('599 12 ** **');
    expect(phoneMasked('599-12-34-56')).toBe('599 12 ** **');
    expect(phoneMasked('0322123456')).toBe('032 2 12 ** **');
    expect(phoneMasked('0422 27 12 34')).toBe('0422 27 ** **');
  });

  it('hides nothing of a number it does not reshape: that one is shown whole', () => {
    expect(phoneMasked('+49 30 123456')).toBeNull();
    expect(phoneMasked('599 12 34 56 / 577 65 43 21')).toBeNull();
    expect(phoneMasked('123456789')).toBeNull();
  });
});
