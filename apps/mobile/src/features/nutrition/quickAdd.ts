/**
 * Quick add ("I ate something that isn't in the list") validation. Mirrors the server's rules
 * (backend food-log.service.ts) so problems show before syncing:
 * - a name (1–80 characters) and calories are required;
 * - at most 3,000 kcal per entry;
 * - if any of protein/carbs/fat is given, calories must match them (4/4/9 kcal per gram) within
 *   25 % or 25 kcal, whichever is larger.
 */
export const QUICK_ADD_MAX_KCAL = 3000;
const ATWATER_TOLERANCE = 0.25;
const NAME_MAX = 80;

export interface QuickAddDraft {
  name: string;
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export type QuickAddErrorCode = 'required' | 'tooLong' | 'notNumber' | 'negative' | 'tooMuch' | 'mismatch';
export interface QuickAddError {
  code: QuickAddErrorCode;
  /** For "mismatch": the calories the macros add up to. */
  expected?: number;
  max?: number;
}

export interface QuickAddValues {
  name: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export type QuickAddResult =
  { ok: true; values: QuickAddValues } | { ok: false; errors: Partial<Record<keyof QuickAddDraft, QuickAddError>> };

export const EMPTY_QUICK_ADD: QuickAddDraft = { name: '', kcal: '', proteinG: '', carbsG: '', fatG: '' };

/** Parses "12", "12.5" and "12,5"; empty → null. */
export function parseAmount(raw: string): number | null | 'invalid' {
  const s = raw.trim().replace(',', '.');
  if (!s) return null;
  if (!/^-?\d*\.?\d+$/.test(s) && !/^-?\d+\.$/.test(s)) return 'invalid';
  return Number(s);
}

export const atwater = (p: number, c: number, f: number): number => p * 4 + c * 4 + f * 9;

/** Validates for `quantity` portions (the server checks quantity × kcal ≤ 3,000). */
export function validateQuickAdd(d: QuickAddDraft, quantity = 1): QuickAddResult {
  const errors: Partial<Record<keyof QuickAddDraft, QuickAddError>> = {};
  const name = d.name.trim();
  if (!name) errors.name = { code: 'required' };
  else if (name.length > NAME_MAX) errors.name = { code: 'tooLong', max: NAME_MAX };

  const nums: Partial<Record<'kcal' | 'proteinG' | 'carbsG' | 'fatG', number>> = {};
  for (const k of ['kcal', 'proteinG', 'carbsG', 'fatG'] as const) {
    const v = parseAmount(d[k]);
    if (v === 'invalid') errors[k] = { code: 'notNumber' };
    else if (v !== null && v < 0) errors[k] = { code: 'negative' };
    else if (v !== null) nums[k] = v;
  }
  if (nums.kcal === undefined && !errors.kcal) errors.kcal = { code: 'required' };
  if (nums.kcal !== undefined && nums.kcal * quantity > QUICK_ADD_MAX_KCAL) {
    errors.kcal = { code: 'tooMuch', max: QUICK_ADD_MAX_KCAL };
  }
  const p = nums.proteinG ?? 0;
  const c = nums.carbsG ?? 0;
  const f = nums.fatG ?? 0;
  if (!errors.kcal && nums.kcal !== undefined && p + c + f > 0) {
    const expected = atwater(p, c, f);
    if (Math.abs(expected - nums.kcal) > Math.max(25, ATWATER_TOLERANCE * expected)) {
      errors.kcal = { code: 'mismatch', expected: Math.round(expected) };
    }
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, values: { name, kcal: nums.kcal ?? 0, proteinG: p, carbsG: c, fatG: f } };
}
