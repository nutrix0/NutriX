import { ExecutionEnvironment } from 'expo-constants';
import { formatPaise, localized, sortPlans, splitBenefits } from '../format';
import { storeRuntime } from '../runtime';
import { plansResponse } from './fixtures';

describe('plans', () => {
  it('formats paise as rupees', () => {
    expect(formatPaise(2900, 'en')).toBe('₹29');
    expect(formatPaise(2075, 'en')).toBe('₹20.75');
  });

  it('lists monthly before yearly', () => {
    const res = plansResponse();
    res.plans.reverse();
    expect(sortPlans(res).map((p) => p.period)).toEqual(['monthly', 'yearly']);
  });

  it("splits the server's benefits into now and later", () => {
    const { now, later } = splitBenefits(plansResponse().benefits);
    expect(now.map((b) => b.key)).toEqual(['ad_free', 'support_development']);
    expect(later.map((b) => b.key)).toEqual(['ai_coach']);
  });

  it('picks the app language from the server text', () => {
    expect(localized({ en: 'a', hi: 'b' }, 'hi')).toBe('b');
    expect(localized({ en: 'a', hi: 'b' }, 'en')).toBe('a');
  });
});

describe('storeRuntime', () => {
  it('detects where purchases and ads can work', () => {
    expect(storeRuntime('web', ExecutionEnvironment.Bare)).toBe('web');
    expect(storeRuntime('android', ExecutionEnvironment.StoreClient)).toBe('expo-go');
    expect(storeRuntime('android', ExecutionEnvironment.Bare)).toBe('native');
    expect(storeRuntime('android', ExecutionEnvironment.Standalone)).toBe('native');
    expect(storeRuntime('ios', ExecutionEnvironment.Bare)).toBe('unsupported');
  });
});
