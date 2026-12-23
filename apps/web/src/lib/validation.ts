/** Client- and server-side checks that mirror the API rules (same rules as the Android app). */
export const MIN_AGE_YEARS = 18;

export type FieldError =
  | 'emailRequired'
  | 'emailInvalid'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'passwordTooLong'
  | 'passwordRepetitive'
  | 'passwordSameAsEmail'
  | 'dobRequired'
  | 'dobInvalid'
  | 'dobFuture'
  | 'underage'
  | 'consentRequired'
  | 'codeInvalid';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function validateEmail(email: string): FieldError | null {
  const e = normalizeEmail(email);
  if (!e) return 'emailRequired';
  if (e.length > 254 || !EMAIL.test(e)) return 'emailInvalid';
  return null;
}

export function validateNewPassword(password: string, email = ''): FieldError | null {
  if (!password) return 'passwordRequired';
  if (password.length < 8) return 'passwordTooShort';
  if (password.length > 128) return 'passwordTooLong';
  if (new Set(password).size < 4) return 'passwordRepetitive';
  if (email && password.toLowerCase() === normalizeEmail(email)) return 'passwordSameAsEmail';
  return null;
}

export interface DobParts {
  day: string;
  month: string;
  year: string;
}

export function parseDob({ day, month, year }: DobParts): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (m < 1 || m > 12 || d < 1 || y < 1900) return null;
  const at = new Date(Date.UTC(y, m - 1, d));
  if (at.getUTCFullYear() !== y || at.getUTCMonth() !== m - 1 || at.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function ageOn(dob: string, today: Date): number {
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  let age = today.getFullYear() - y;
  const month = today.getMonth() + 1;
  if (month < m || (month === m && today.getDate() < d)) age -= 1;
  return age;
}

export function validateDob(parts: DobParts, today: Date = new Date()): FieldError | null {
  if (!parts.day && !parts.month && !parts.year) return 'dobRequired';
  const dob = parseDob(parts);
  if (!dob) return 'dobInvalid';
  const age = ageOn(dob, today);
  if (age < 0) return 'dobFuture';
  if (age > 120) return 'dobInvalid';
  if (age < MIN_AGE_YEARS) return 'underage';
  return null;
}

export const validateCode = (code: string): FieldError | null => (/^\d{6}$/.test(code.trim()) ? null : 'codeInvalid');
