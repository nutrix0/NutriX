import { AdSession, adDecision, type AdDecisionInput } from '../ads';
import type { AdsConfig } from '../types';
import { adsConfig } from './fixtures';

const config = adsConfig();
const base: AdDecisionInput = {
  screen: 'today',
  runtime: 'native',
  entitlementKnown: true,
  adFree: false,
  config,
  consent: { canRequestAds: true, personalised: false },
  appAllowsPersonalised: false,
  testBannerUnit: 'test-banner',
};

describe('adDecision', () => {
  it('shows a non-personalised banner to a free user on an allowed screen', () => {
    expect(adDecision(base)).toEqual({ show: true, unitId: 'test-banner', nonPersonalized: true });
  });

  it.each([
    ['web', { runtime: 'web' }, 'runtime'],
    ['Expo Go', { runtime: 'expo-go' }, 'runtime'],
    ['entitlement unknown', { entitlementKnown: false }, 'unknown_entitlement'],
    ['premium', { adFree: true }, 'ad_free'],
    ['ads off on the server', { config: { ...config, enabled: false } }, 'disabled'],
    ['no config', { config: undefined }, 'disabled'],
    ['consent step not done', { consent: null }, 'consent_pending'],
    ['consent refused', { consent: { canRequestAds: false, personalised: false } }, 'no_consent'],
    ['no unit id', { testBannerUnit: '' }, 'no_unit'],
    [
      'placement switched off',
      {
        config: adsConfig({
          placements: { ...config.placements, today_banner: { enabled: false, format: 'banner', unitId: null } },
        }),
      },
      'screen_not_allowed',
    ],
    ['screen blocked by the server', { config: adsConfig({ blockedScreens: ['today'] }) }, 'screen_not_allowed'],
  ] as const)('hides ads: %s', (_name, over, reason) => {
    expect(adDecision({ ...base, ...over } as AdDecisionInput)).toEqual({ show: false, reason });
  });

  it.each(['workout', 'onboarding', 'health', 'coach', 'privacy', 'premium'])(
    'never shows ads on %s, even if the server lists it',
    (screen) => {
      expect(adDecision({ ...base, screen })).toEqual({ show: false, reason: 'screen_not_allowed' });
    },
  );

  it('never shows ads on workout history, though the server has a placement for it', () => {
    expect(adDecision({ ...base, screen: 'workout_history' })).toMatchObject({ reason: 'screen_not_allowed' });
  });

  it('stays non-personalised while the server says so, whatever the consents', () => {
    const ump = { canRequestAds: true, personalised: true };
    expect(adDecision({ ...base, consent: ump, appAllowsPersonalised: true })).toMatchObject({ nonPersonalized: true });
  });

  it('personalises only with both Google consent and the NutriX privacy choice', () => {
    const open = { ...adsConfig(), nonPersonalizedOnly: false } as unknown as AdsConfig;
    const ump = { canRequestAds: true, personalised: true };
    expect(adDecision({ ...base, config: open, consent: ump })).toMatchObject({ nonPersonalized: true });
    expect(adDecision({ ...base, config: open, appAllowsPersonalised: true })).toMatchObject({ nonPersonalized: true });
    expect(adDecision({ ...base, config: open, consent: ump, appAllowsPersonalised: true })).toMatchObject({
      nonPersonalized: false,
    });
  });

  it('uses the placement unit, then the build env, then the test unit', () => {
    const withUnit = adsConfig({
      placements: { ...config.placements, progress_native: { enabled: true, format: 'native', unitId: 'server-unit' } },
    });
    expect(adDecision({ ...base, screen: 'progress', config: withUnit })).toMatchObject({ unitId: 'server-unit' });
    expect(adDecision({ ...base, envBannerUnit: 'env-unit' })).toMatchObject({ unitId: 'env-unit' });
  });

  it('uses only the test unit in test mode', () => {
    const test = adsConfig({
      testMode: true,
      placements: { ...config.placements, today_banner: { enabled: true, format: 'banner', unitId: 'real-unit' } },
    });
    expect(adDecision({ ...base, config: test, envBannerUnit: 'env-unit' })).toMatchObject({ unitId: 'test-banner' });
  });
});

describe('AdSession caps', () => {
  const freq = { maxPerScreen: 1, minRefreshSeconds: 60, interstitials: false as const };

  it('allows one ad per screen at a time', () => {
    const s = new AdSession();
    expect(s.request('today', 'a', 0, freq)).toBe('granted');
    expect(s.request('today', 'b', 1, freq)).toBe('denied');
    expect(s.request('diet', 'c', 2, freq)).toBe('granted');
  });

  it('asks a screen for a new ad at most every minRefreshSeconds', () => {
    const s = new AdSession();
    s.request('today', 'a', 0, freq);
    s.release('a');
    expect(s.request('today', 'b', 30_000, freq)).toBe('denied');
    s.release('b');
    expect(s.request('today', 'c', 61_000, freq)).toBe('granted');
  });

  it('keeps a slot answer while it is on screen', () => {
    const s = new AdSession();
    expect(s.request('today', 'a', 0, freq)).toBe('granted');
    expect(s.request('today', 'a', 1, freq)).toBe('granted');
    s.release('a');
    expect(s.ticket('a')).toBeUndefined();
  });

  it('starts over after the app was in the background', () => {
    const s = new AdSession();
    const listener = jest.fn();
    s.subscribe(listener);
    s.request('today', 'a', 0, freq);
    s.reset();
    expect(listener).toHaveBeenCalled();
    expect(s.request('today', 'b', 1, freq)).toBe('granted');
  });
});
