/**
 * A business types its phone number any way it likes ("+995599123456", "599-12-34-56",
 * "995 599 123456"): the dashboard only limits the length. On the profile the number is the
 * text of the call button, so it is shown the way people here read one, in groups, and the
 * link under it dials the full international number.
 *
 * Only Georgian numbers are reshaped. Anything else (a foreign number, two numbers in one
 * field, an extension) is shown as typed, with its spaces tidied: a wrong guess would put a
 * number on the button that nobody can call.
 */

/** The nine digits of a Georgian number without the country code, or null. */
function national(raw: string): string | null {
  const text = raw.trim();
  // two numbers, an extension, words: not ours to reshape
  if (!/^[+\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.startsWith('00995')) digits = digits.slice(5);
  else if (digits.length === 12 && digits.startsWith('995')) digits = digits.slice(3);
  else if (text.startsWith('+')) return null; // another country's code
  else if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1); // 032 2…, 0422 …
  if (digits.length !== 9) return null;
  // mobiles start with 5; landlines with a region's code (32 Tbilisi, 422 Batumi, 431 Kutaisi…)
  return /^[2-57]/.test(digits) ? digits : null;
}

/** The number as the call button shows it: "599 12 34 56"; a landline "032 2 12 34 56". */
export function phoneText(raw: string | null | undefined): string {
  if (!raw) return '';
  const n = national(raw);
  if (!n) return raw.trim().replace(/\s+/g, ' ');
  if (n.startsWith('5')) return `${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
  // landlines are dialled with a 0 inside the country; Tbilisi's code is two digits
  if (n.startsWith('32')) return `032 ${n[2]} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
  return `0${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
}

/**
 * The number with its last four digits hidden: "599 12 ** **". Computers show this until
 * „ნომრის ნახვა" is pressed (the profile's call button). Null for a number that is not
 * reshaped above: that one is always shown whole, since nobody can say where its end is.
 */
export function phoneMasked(raw: string | null | undefined): string | null {
  if (!raw || !national(raw)) return null;
  // every shape above ends in two pairs: "34 56"
  return phoneText(raw).slice(0, -5) + '** **';
}

/** The link that dials it: "tel:+995599123456". An unknown shape keeps its digits and a leading +. */
export function phoneHref(raw: string | null | undefined): string {
  if (!raw) return '';
  const n = national(raw);
  if (n) return `tel:+995${n}`;
  const text = raw.trim();
  return 'tel:' + (text.startsWith('+') ? '+' : '') + text.replace(/[^\d]/g, '');
}
