/** Client-side checks that mirror the API rules, so most mistakes are caught before a request. */

export const MIN_AGE_YEARS = 18;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Error keys in the `auth` namespace (`errors.*`). */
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
  | 'codeInvalid'
  | 'passwordsDiffer';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export function validateEmail(email: string): FieldError | null {
  const e = normalizeEmail(email);
  if (!e) return 'emailRequired';
  if (e.length > 254 || !EMAIL.test(e)) return 'emailInvalid';
  return null;
}

/** Length and variety rules; the server also rejects very common passwords. */
export function validateNewPassword(password: string, email = ''): FieldError | null {
  if (!password) return 'passwordRequired';
  if (password.length < PASSWORD_MIN) return 'passwordTooShort';
  if (password.length > PASSWORD_MAX) return 'passwordTooLong';
  if (new Set(password).size < 4) return 'passwordRepetitive';
  if (email && password.toLowerCase() === normalizeEmail(email)) return 'passwordSameAsEmail';
  return null;
}

export interface DobParts {
  day: string;
  month: string;
  year: string;
}

/** Parses day/month/year inputs into `YYYY-MM-DD`, or null if they don't form a real date. */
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

/** Whole years between a `YYYY-MM-DD` birth date and `today` (local calendar date). */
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

export interface RegisterForm {
  email: string;
  password: string;
  dob: DobParts;
  acceptedTerms: boolean;
}

export type RegisterErrors = Partial<Record<'email' | 'password' | 'dob' | 'consents', FieldError>>;

export function validateRegister(form: RegisterForm, today: Date = new Date()): RegisterErrors {
  const errors: RegisterErrors = {};
  const email = validateEmail(form.email);
  if (email) errors.email = email;
  const password = validateNewPassword(form.password, form.email);
  if (password) errors.password = password;
  const dob = validateDob(form.dob, today);
  if (dob) errors.dob = dob;
  if (!form.acceptedTerms) errors.consents = 'consentRequired';
  return errors;
}

export const hasErrors = (errors: object): boolean => Object.values(errors).some(Boolean);
