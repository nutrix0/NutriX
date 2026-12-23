import en from '@/i18n/en';
import hi from '@/i18n/hi';
import labels from '@/i18n/labels.json';
import { fmt, label } from '@/i18n';
import { isLocale, localePath, splitLocale } from '@/lib/locale';

function shape(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return [`${path}[${value.length}]`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  return [path];
}

function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`));
  return [];
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  it('Hindi has exactly the English keys, with lists of the same length', () => {
    expect(shape(hi)).toEqual(shape(en));
  });

  it('Hindi keeps every placeholder', () => {
    const hiStrings = new Map(strings(hi));
    for (const [path, text] of strings(en))
      expect([path, placeholders(hiStrings.get(path) ?? '')]).toEqual([path, placeholders(text)]);
  });

  it('Hindi is actually translated', () => {
    const same = strings(en).filter(([path, text]) => text.length > 20 && new Map(strings(hi)).get(path) === text);
    expect(same).toEqual([]);
  });

  it('label tables match between languages', () => {
    expect(shape(labels.hi)).toEqual(shape(labels.en));
  });

  it('fills placeholders and falls back for unknown labels', () => {
    expect(fmt('{n} of {total}', { n: 2, total: 5 })).toBe('2 of 5');
    expect(fmt('Hello {name}')).toBe('Hello {name}');
    expect(label('en', 'slots', 'mid_morning')).not.toContain('_');
    expect(label('en', 'muscles', 'brand_new_muscle')).toBe('brand new muscle');
  });
});

describe('locale paths', () => {
  it('keeps English unprefixed and Hindi under /hi', () => {
    expect(localePath('en', '/foods')).toBe('/foods');
    expect(localePath('hi', '/foods')).toBe('/hi/foods');
    expect(localePath('hi', '/')).toBe('/hi');
    expect(localePath('en', '/')).toBe('/');
  });

  it('splits a pathname into locale and path', () => {
    expect(splitLocale('/hi/app/progress')).toEqual({ locale: 'hi', path: '/app/progress' });
    expect(splitLocale('/hi')).toEqual({ locale: 'hi', path: '/' });
    expect(splitLocale('/history')).toEqual({ locale: 'en', path: '/history' });
    expect(isLocale('fr')).toBe(false);
  });
});
