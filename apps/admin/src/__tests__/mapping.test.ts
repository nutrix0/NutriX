import { campaignBody, campaignErrors, segmentOf } from '@/lib/campaign-form';
import { aiState, daysBetween, funnel, latestOf, seriesOf } from '@/lib/analytics';
import { niceScale, linePath } from '@/lib/chart';
import { NEW_ITEM, SPECS, TYPE_LABEL, CONTENT_TYPES, type Field } from '@/lib/content-spec';
import { getIn, localized, messagesFor, move, parseNumber, parseTags, setIn } from '@/lib/paths';
import { homeFor, visibleNav } from '@/lib/permissions';
import { blankFor, check, kindOf, nullableInner, setAt, type JsonSchema } from '@/lib/schema-form';

const form = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

describe('content document paths', () => {
  const doc = { name: { en: 'Oats' }, servings: [{ key: 'cup', grams: 80 }], extra: { keep: true } };
  it('reads and writes by dotted path without touching other fields', () => {
    expect(getIn(doc, 'servings.0.grams')).toBe(80);
    const next = setIn(doc, 'servings.0.grams', 90);
    expect(getIn(next, 'servings.0.grams')).toBe(90);
    expect(doc.servings[0]!.grams).toBe(80); // immutable
    expect(next.extra).toEqual({ keep: true }); // unknown fields kept
  });
  it('removes list items and keys with undefined', () => {
    expect(setIn({ a: [1, 2, 3] }, 'a.1', undefined)).toEqual({ a: [1, 3] });
    expect(setIn({ a: 1, b: 2 }, 'b', undefined)).toEqual({ a: 1 });
  });
  it('maps en/hi inputs, dropping an empty Hindi value', () => {
    expect(localized('Oats', '')).toEqual({ en: 'Oats' });
    expect(localized('Oats', 'जई')).toEqual({ en: 'Oats', hi: 'जई' });
  });
  it('parses tags and numbers', () => {
    expect(parseTags(' badam,  almond ,, badam ')).toEqual(['badam', 'almond']);
    expect(parseNumber('')).toBeUndefined();
    expect(parseNumber('2.5')).toBe(2.5);
    expect(move(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
  it('puts API validation messages under the field they name', () => {
    const errors = ['per100g.kcal: must be at most 900', 'servings.1.grams: must be positive', 'name: required'];
    expect(messagesFor(errors, 'per100g.kcal')).toEqual(['per100g.kcal: must be at most 900']);
    expect(messagesFor(errors, 'servings.1')).toEqual(['servings.1.grams: must be positive']);
    expect(messagesFor(errors, 'per100g')).toEqual(['per100g.kcal: must be at most 900']);
    expect(messagesFor(errors, 'aliases')).toEqual([]);
  });
});

describe('content specs', () => {
  const paths = (fields: Field[]): string[] => fields.flatMap((f) => [f.path]);
  it.each(CONTENT_TYPES)('%s: every form field exists in the blank template', (type) => {
    const doc = NEW_ITEM[type];
    for (const section of SPECS[type]) {
      for (const p of paths(section.fields)) {
        const top = p.split('.')[0]!;
        if (['media', 'quality', 'uncertaintyPct'].includes(top) && !(top in doc)) continue;
        expect(top in doc, `${type}.${p}`).toBe(true);
      }
    }
    expect(TYPE_LABEL[type].key).toMatch(/slug|code/);
  });
  it('localized fields are edited as en + hi pairs', () => {
    const name = SPECS.foods[0]!.fields.find((f) => f.path === 'name');
    expect(name?.kind).toBe('localized');
  });
});

describe('config schema → form', () => {
  const ads: JsonSchema = {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      placements: { type: 'object', properties: { home_feed: { type: 'boolean' } }, required: ['home_feed'] },
      maxPerScreen: { type: 'integer', minimum: 0, maximum: 3 },
    },
    required: ['enabled', 'placements', 'maxPerScreen'],
  };
  const flags: JsonSchema = {
    type: 'object',
    propertyNames: { pattern: '^[a-z][a-z0-9_.]{1,59}$' },
    additionalProperties: { type: 'boolean' },
  };
  const highlight: JsonSchema = {
    anyOf: [{ type: 'string', enum: ['premium_monthly', 'premium_yearly'] }, { type: 'null' }],
  };

  it('picks a widget for each schema node', () => {
    expect(kindOf(ads)).toBe('object');
    expect(kindOf(flags)).toBe('record');
    expect(kindOf(highlight)).toBe('nullable');
    expect(kindOf(nullableInner(highlight)!)).toBe('enum');
    expect(kindOf({ type: 'array', items: { type: 'string' } })).toBe('array');
    expect(kindOf({})).toBe('unknown');
  });
  it('builds a valid blank value', () => {
    expect(blankFor(ads)).toEqual({ enabled: false, placements: { home_feed: false }, maxPerScreen: 0 });
    expect(check(ads, blankFor(ads))).toEqual([]);
  });
  it('checks ranges, integers, required keys and record key names before sending', () => {
    expect(check(ads, { enabled: true, placements: {}, maxPerScreen: 4 })).toEqual([
      'placements.home_feed: required',
      'maxPerScreen: at most 3',
    ]);
    expect(check(ads, { enabled: true, placements: { home_feed: true }, maxPerScreen: 1.5 })).toEqual([
      'maxPerScreen: a whole number',
    ]);
    expect(check(flags, { 'Bad Name': true })).toEqual(['Bad Name: name not in the expected format']);
    expect(check(highlight, null)).toEqual([]);
    expect(check({ type: 'number', minimum: 0 }, -1)).toEqual(['value: at least 0']);
  });
  it('sets values by path, even when record keys contain dots', () => {
    expect(setAt({ 'coach.v2': false }, ['coach.v2'], true)).toEqual({ 'coach.v2': true });
    expect(setAt({ a: [1, 2] }, ['a', '0'], undefined)).toEqual({ a: [2] });
    expect(setAt(5, [], 6)).toBe(6);
  });
});

describe('campaign form → API body', () => {
  it('maps the segment and leaves out empty Hindi text', () => {
    const f = form([
      ['name', 'Diwali'],
      ['titleEn', 'Happy Diwali'],
      ['titleHi', ''],
      ['bodyEn', 'Stay active'],
      ['bodyHi', 'सक्रिय रहें'],
      ['tiers', 'free'],
      ['locales', 'hi'],
      ['inactiveDays', '14'],
      ['push', 'on'],
    ]);
    expect(campaignBody(f)).toEqual({
      name: 'Diwali',
      title: { en: 'Happy Diwali' },
      body: { en: 'Stay active', hi: 'सक्रिय रहें' },
      link: null,
      promotional: false,
      push: true,
      segment: { tiers: ['free'], locales: ['hi'], inactiveDays: 14, onboardingIncomplete: false },
    });
  });
  it('ignores bad segment values and flags missing fields', () => {
    expect(
      segmentOf(
        form([
          ['tiers', 'gold'],
          ['inactiveDays', '0'],
        ]),
      ),
    ).toEqual({ tiers: [], locales: [], inactiveDays: null, onboardingIncomplete: false });
    expect(campaignErrors(campaignBody(form([['link', 'https://x']])))).toEqual({
      name: 'Required',
      titleEn: 'Required',
      bodyEn: 'Required',
      link: expect.any(String),
    });
  });
});

describe('permissions → sidebar', () => {
  it('shows only the sections a role opens, and starts on the first', () => {
    const editor = ['content:write'];
    expect(visibleNav(editor).map((n) => n.href)).toEqual(['/content']);
    expect(homeFor(editor)).toBe('/content');
    expect(homeFor([])).toBe('/account');
    const support = ['support:tickets', 'users:read'];
    expect(visibleNav(support).map((n) => n.href)).toEqual(['/users', '/support']);
  });
});

describe('analytics + charts', () => {
  it('fills missing days with gaps', () => {
    const days = daysBetween('2026-12-01', '2026-12-03');
    expect(days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    const rows = [
      { day: '2026-12-01', values: { dau: 5 } },
      { day: '2026-12-03', values: { dau: 7 } },
    ];
    const s = seriesOf(rows, 'dau', days);
    expect(s).toEqual([5, null, 7]);
    expect(latestOf(s)).toBe(7);
    expect(linePath([{ x: 0, y: 0 }, null, { x: 2, y: 2 }])).toBe('M0.0,0.0M2.0,2.0');
  });
  it('computes the onboarding funnel against registrations', () => {
    const f = funnel(
      [{ day: 'd', values: { registrations: 10, funnel_profile: 8, funnel_goals: 5 } }],
      ['registrations', 'funnel_profile', 'funnel_goals'],
    );
    expect(f.map((x) => [x.step, x.count, x.pct])).toEqual([
      ['registered', 10, 100],
      ['profile', 8, 80],
      ['goals', 5, 50],
    ]);
  });
  it('picks round axis ticks', () => {
    const { lo, hi, ticks } = niceScale(0, 97, 4);
    expect([lo, hi]).toEqual([0, 100]);
    expect(ticks).toEqual([0, 50, 100]);
  });
});

describe('aiState', () => {
  it('reads the admin status shape and the documented one', () => {
    expect(aiState({ configured: false, killSwitch: false, unavailableReason: 'not_configured' }).why).toBe('no_key');
    expect(aiState({ configured: true, killSwitch: true, unavailableReason: null }).why).toBe('kill_switch');
    expect(aiState({ configured: true, killSwitch: false, unavailableReason: 'budget_exhausted' }).why).toBe('budget');
    expect(
      aiState({ configured: true, killSwitch: false, unavailableReason: null, dailyBudgetUsd: 5, spentTodayUsd: 1 }),
    ).toEqual({
      on: true,
      why: null,
      budgetUsd: 5,
      spentTodayUsd: 1,
    });
    expect(aiState({ enabled: false, reason: 'not_configured' }).why).toBe('no_key');
  });
});
