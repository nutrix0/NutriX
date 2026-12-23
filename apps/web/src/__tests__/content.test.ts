import { describeAgent } from '@/lib/user-agent';
import { webPathFor } from '@/lib/deep-links';
import { parseFrontmatter } from '@/lib/frontmatter';
import { renderMarkdown } from '@/lib/markdown';
import { buildSitemap } from '@/lib/sitemap';
import { ulid } from '@/lib/ulid';
import { ageOn, parseDob, validateDob, validateEmail, validateNewPassword } from '@/lib/validation';

describe('frontmatter and markdown', () => {
  it('splits frontmatter from the body', () => {
    const { data, body } = parseFrontmatter('---\ntitle: How targets work\ndate: 2026-12-20\n---\n# Hi\n');
    expect(data).toEqual({ title: 'How targets work', date: '2026-12-20' });
    expect(body).toBe('# Hi\n');
    expect(parseFrontmatter('no frontmatter').data).toEqual({});
  });

  it('drops raw HTML so documents from the API cannot inject markup', () => {
    const html = renderMarkdown('Hello <script>alert(1)</script> **world**\n\n<img src=x onerror=alert(1)>');
    expect(html).toContain('<strong>world</strong>');
    expect(html).not.toMatch(/<script|onerror/);
  });
});

describe('sitemap', () => {
  const map = buildSitemap('https://nutrix.example/', {
    exercises: [{ slug: 'push-up', updatedAt: '2026-12-01T00:00:00.000Z' }],
    foods: [{ slug: 'almonds', updatedAt: null }],
    recipes: [{ slug: 'toor-dal-tadka', updatedAt: null }],
    posts: [{ slug: 'indian-meal-plans', date: '2026-12-20' }],
  });

  it('lists each page in both languages with alternates', () => {
    const urls = map.map((e) => e.url);
    expect(urls).toContain('https://nutrix.example/');
    expect(urls).toContain('https://nutrix.example/hi');
    expect(urls).toContain('https://nutrix.example/exercises/push-up');
    expect(urls).toContain('https://nutrix.example/hi/recipes/toor-dal-tadka');
    expect(urls).toContain('https://nutrix.example/hi/blog/indian-meal-plans');
    const food = map.find((e) => e.url === 'https://nutrix.example/foods/almonds');
    expect(food?.alternates?.languages).toEqual({
      en: 'https://nutrix.example/foods/almonds',
      hi: 'https://nutrix.example/hi/foods/almonds',
    });
  });

  it('never lists the dashboard or sign-in pages', () => {
    expect(map.some((e) => /\/app|login|register/.test(e.url))).toBe(false);
  });

  it('uses real modification dates only', () => {
    expect(map.find((e) => e.url.endsWith('/exercises/push-up'))?.lastModified).toBe('2026-12-01T00:00:00.000Z');
    expect(map.find((e) => e.url.endsWith('/foods/almonds'))?.lastModified).toBeUndefined();
  });
});

describe('form validation (mirrors the app)', () => {
  it('checks emails and passwords', () => {
    expect(validateEmail('  Asha@Example.COM ')).toBeNull();
    expect(validateEmail('asha@')).toBe('emailInvalid');
    expect(validateNewPassword('short')).toBe('passwordTooShort');
    expect(validateNewPassword('aaaaaaaaaa')).toBe('passwordRepetitive');
    expect(validateNewPassword('asha@example.com', 'asha@example.com')).toBe('passwordSameAsEmail');
    expect(validateNewPassword('correct horse battery')).toBeNull();
  });

  it('applies the 18+ age gate on real calendar dates', () => {
    const today = new Date(2026, 11, 23);
    expect(parseDob({ day: '31', month: '2', year: '2000' })).toBeNull();
    expect(ageOn('2008-12-24', today)).toBe(17);
    expect(validateDob({ day: '24', month: '12', year: '2008' }, today)).toBe('underage');
    expect(validateDob({ day: '23', month: '12', year: '2008' }, today)).toBeNull();
    expect(validateDob({ day: '1', month: '1', year: '2030' }, today)).toBe('dobFuture');
    expect(validateDob({ day: '', month: '', year: '' }, today)).toBe('dobRequired');
  });
});

describe('small helpers', () => {
  it('makes ULIDs the API accepts, ordered by time', () => {
    const a = ulid(1_700_000_000_000);
    const b = ulid(1_700_000_000_001);
    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(a.slice(0, 10) < b.slice(0, 10)).toBe(true);
  });

  it('maps app links to dashboard pages', () => {
    expect(webPathFor('nutrix://progress/badges/weigh_ins_12')).toBe('/app/progress');
    expect(webPathFor('nutrix://reports/2026-12-21')).toBe('/app/reports/2026-12-21');
    expect(webPathFor('https://elsewhere.example')).toBeNull();
    expect(webPathFor('nutrix://unknown')).toBeNull();
  });

  it('describes devices', () => {
    expect(
      describeAgent(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
      ),
    ).toBe('Chrome · Linux');
    expect(describeAgent('Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe(
      'Firefox · Windows',
    );
    expect(describeAgent('okhttp/4.12.0')).toBe('NutriX for Android');
    expect(describeAgent(null)).toBeNull();
  });
});
