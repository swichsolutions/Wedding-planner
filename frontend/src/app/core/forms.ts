import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * A form was sent with something wrong in it: move focus to the first invalid control inside
 * a host element (WCAG focus management), and let every invalid one shake once, so the
 * refusal is felt and each field to fix is seen (2026-12-10).
 */
export function focusFirstInvalid(host: HTMLElement): void {
  const invalid = host.querySelectorAll<HTMLElement>('input.ng-invalid, select.ng-invalid, textarea.ng-invalid');
  invalid[0]?.focus();
  refuse(invalid);
}

/** The same movement as the error line's (`refuse` in styles/_components.scss). */
const REFUSE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-6px)', offset: 0.18 },
  { transform: 'translateX(5px)', offset: 0.4 },
  { transform: 'translateX(-3px)', offset: 0.62 },
  { transform: 'translateX(2px)', offset: 0.82 },
  { transform: 'translateX(0)' },
];

/** Shake each of these once. Only at the moment a form is refused, never while someone types. */
export function refuse(fields: Iterable<HTMLElement>): void {
  if (typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const field of fields) {
    // a tick box is too small to be seen moving: its whole row shakes
    const el = (field as HTMLInputElement).type === 'checkbox' ? (field.closest('label') ?? field) : field;
    el.animate?.(REFUSE, { duration: 340, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
}

// A person's name: at least one letter, and only letters (any script — Georgian, Latin, …),
// combining marks (\p{M} — decomposed input like "é" typed as e+U+0301 must validate),
// spaces, hyphens, apostrophes and dots. Rejects digit-only or number-containing input like "123".
const NAME_RE = /^(?=.*\p{L})[\p{L}\p{M} .'’-]+$/u;

/**
 * Validator for human name fields. Only trips when the field has (trimmed) content that isn't a
 * valid name — emptiness is left to Validators.required so "required" and "invalid" stay distinct.
 */
export function nameValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = (control.value ?? '').trim();
    if (!value) return null;
    return NAME_RE.test(value) ? null : { name: true };
  };
}

/** At least `min` characters once the spaces around the text are gone: the text is sent
 * trimmed, and the server counts what it receives. Reported as `minlength`, like the
 * built-in validator. Empty text is left to `required`. */
export function trimmedMinLength(min: number): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const length = (control.value ?? '').trim().length;
    return length > 0 && length < min ? { minlength: { requiredLength: min, actualLength: length } } : null;
  };
}

/** Not empty and not only spaces. Reported as `required`. */
export function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return (control.value ?? '').trim() ? null : { required: true };
}

/**
 * The password rules the backend actually enforces: ASP.NET Identity with RequiredLength = 8 and
 * RequireDigit/Lowercase/Uppercase (RequireNonAlphanumeric is turned off — no symbol required). The
 * client must mirror these, or users pass here and fail server-side. Uses Unicode-aware upper/lower/
 * digit checks to match .NET's char.IsUpper/IsLower/IsDigit.
 */
export interface PasswordChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
}

export function passwordChecks(value: string): PasswordChecks {
  return {
    length: value.length >= 8,
    upper: /\p{Lu}/u.test(value),
    lower: /\p{Ll}/u.test(value),
    digit: /\p{Nd}/u.test(value),
  };
}

/** Group validator: newPassword and confirmPassword must match. Emptiness is left to
 * Validators.required per field. */
export function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const np = group.get('newPassword')?.value;
  const cp = group.get('confirmPassword')?.value;
  return np && cp && np !== cp ? { mismatch: true } : null;
}

/** Fails with the list of unmet rule keys; leaves emptiness to Validators.required. */
export function passwordValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: string = control.value ?? '';
    if (!value) return null;
    const checks = passwordChecks(value);
    const unmet = (Object.keys(checks) as (keyof PasswordChecks)[]).filter((k) => !checks[k]);
    return unmet.length ? { password: unmet } : null;
  };
}
