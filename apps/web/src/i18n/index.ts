import type { Locale } from '@/lib/locale';
import en, { type Dict } from './en';
import hi from './hi';
import labelsJson from './labels.json';

export type { Dict };

const DICTS: Record<Locale, Dict> = { en, hi };

export const getDict = (locale: Locale): Dict => DICTS[locale];

/** Fills `{name}` placeholders. Unknown placeholders are left as they are. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}

type LabelGroups = typeof labelsJson.en;
export type LabelGroup = {
  [K in keyof LabelGroups]: LabelGroups[K] extends Record<string, string> ? K : never;
}[keyof LabelGroups];

/** Display name for an API enum value (muscle, equipment, category…); falls back to a readable key. */
export function label(locale: Locale, group: LabelGroup, key: string | null | undefined): string {
  if (!key) return '';
  const table = labelsJson[locale][group] as Record<string, string>;
  return table[key] ?? key.replace(/_/g, ' ');
}

export const labels = (locale: Locale) => labelsJson[locale];
