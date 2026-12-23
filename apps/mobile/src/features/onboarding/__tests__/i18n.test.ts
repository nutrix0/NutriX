import enHealth from '../../../i18n/locales/en/health.json';
import enOnboarding from '../../../i18n/locales/en/onboarding.json';
import enTargets from '../../../i18n/locales/en/targets.json';
import hiHealth from '../../../i18n/locales/hi/health.json';
import hiOnboarding from '../../../i18n/locales/hi/onboarding.json';
import hiTargets from '../../../i18n/locales/hi/targets.json';

/** Flattens nested keys; arrays count as one value. */
function keysOf(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k));
}

describe.each([
  ['onboarding', enOnboarding, hiOnboarding],
  ['health', enHealth, hiHealth],
  ['targets', enTargets, hiTargets],
])('%s translations', (_ns, en, hi) => {
  it('Hindi has exactly the English keys', () => {
    expect(keysOf(hi).sort()).toEqual(keysOf(en).sort());
  });

  it('Hindi keeps the same {{placeholders}}', () => {
    const flat = (o: unknown, p = ''): [string, string][] =>
      typeof o === 'string'
        ? [[p, o]]
        : Array.isArray(o)
          ? []
          : Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => flat(v, p ? `${p}.${k}` : k));
    const hiMap = new Map(flat(hi));
    for (const [key, text] of flat(en)) {
      const vars = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();
      expect([key, vars(hiMap.get(key) ?? '')]).toEqual([key, vars(text)]);
    }
  });
});
