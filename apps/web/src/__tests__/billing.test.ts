import { describe, expect, it } from 'vitest';
import {
  billingBanner,
  canCancelOnWeb,
  canSubscribe,
  checkoutOptions,
  hasRenewingSubscription,
  isCheckoutSuccess,
  isPlanId,
  isTestKey,
  rupees,
  yearlySavingPct,
  type EntitlementView,
} from '@/lib/billing';

const ent = (over: Partial<EntitlementView>): EntitlementView => ({
  tier: 'premium',
  source: 'razorpay',
  status: 'active',
  currentPeriodEnd: '2027-01-23T00:00:00.000Z',
  cancelAtPeriodEnd: false,
  graceUntil: null,
  ...over,
});

describe('rupees', () => {
  it('formats whole rupees without decimals and paise with two', () => {
    expect(rupees('en', 2900)).toBe('₹29');
    expect(rupees('en', 24900)).toBe('₹249');
    expect(rupees('en', 2950)).toBe('₹29.50');
    expect(rupees('hi', 2900)).toContain('29');
  });
  it('groups large amounts the Indian way', () => {
    expect(rupees('en', 1_00_000_00)).toBe('₹1,00,000');
  });
});

describe('plans and keys', () => {
  it('accepts only known plan ids', () => {
    expect(isPlanId('premium_monthly')).toBe(true);
    expect(isPlanId('premium_yearly')).toBe(true);
    expect(isPlanId('premium_lifetime')).toBe(false);
    expect(isPlanId(undefined)).toBe(false);
  });
  it('recognises Razorpay test keys', () => {
    expect(isTestKey('rzp_test_abc')).toBe(true);
    expect(isTestKey('rzp_live_abc')).toBe(false);
    expect(isTestKey(null)).toBe(false);
  });
  it('computes the yearly saving', () => {
    expect(yearlySavingPct(2900, 24900)).toBe(28);
    expect(yearlySavingPct(2900, 40000)).toBe(0);
    expect(yearlySavingPct(0, 24900)).toBe(0);
  });
});

describe('billingBanner', () => {
  it('shows nothing for a healthy subscription or the free plan', () => {
    expect(billingBanner(ent({}))).toBeNull();
    expect(billingBanner(null)).toBeNull();
    expect(billingBanner(ent({ tier: 'free', source: null, status: null }))).toBeNull();
  });
  it('warns during grace with the grace end date', () => {
    expect(billingBanner(ent({ status: 'grace', graceUntil: '2027-01-26T00:00:00.000Z' }))).toEqual({
      kind: 'grace',
      until: '2027-01-26T00:00:00.000Z',
      tone: 'warning',
    });
  });
  it('flags on-hold as danger and paused as a warning', () => {
    expect(billingBanner(ent({ status: 'on_hold', tier: 'free' }))?.kind).toBe('on_hold');
    expect(billingBanner(ent({ status: 'on_hold', tier: 'free' }))?.tone).toBe('danger');
    expect(billingBanner(ent({ status: 'paused', tier: 'free', source: 'play' }))?.kind).toBe('paused');
  });
  it('explains a cancellation that takes effect at period end', () => {
    const b = billingBanner(ent({ status: 'cancelled', cancelAtPeriodEnd: true }));
    expect(b).toEqual({ kind: 'cancel_scheduled', until: '2027-01-23T00:00:00.000Z', tone: 'warning' });
    expect(billingBanner(ent({ status: 'active', cancelAtPeriodEnd: true }))?.kind).toBe('cancel_scheduled');
  });
  it('waits for confirmation while pending', () => {
    expect(billingBanner(ent({ status: 'pending', tier: 'free' }))?.kind).toBe('pending');
  });
  it('shows ended only when Premium is really gone', () => {
    expect(billingBanner(ent({ status: 'expired', tier: 'free' }))?.kind).toBe('expired');
    expect(billingBanner(ent({ status: 'replaced', tier: 'premium' }))).toBeNull();
  });
});

describe('subscription rules', () => {
  it('knows which subscriptions still renew', () => {
    expect(hasRenewingSubscription(ent({}))).toBe(true);
    expect(hasRenewingSubscription(ent({ status: 'grace' }))).toBe(true);
    expect(hasRenewingSubscription(ent({ cancelAtPeriodEnd: true }))).toBe(false);
    expect(hasRenewingSubscription(ent({ status: 'expired' }))).toBe(false);
    expect(hasRenewingSubscription(ent({ source: 'grant' }))).toBe(false);
  });
  it('cancels only web subscriptions here; Play ones are managed in Play', () => {
    expect(canCancelOnWeb(ent({}))).toBe(true);
    expect(canCancelOnWeb(ent({ source: 'play' }))).toBe(false);
    expect(canCancelOnWeb(ent({ cancelAtPeriodEnd: true }))).toBe(false);
  });
  it('never offers a second subscription to someone already renewing', () => {
    expect(canSubscribe(null)).toBe(true);
    expect(canSubscribe(ent({ tier: 'free', source: null, status: null }))).toBe(true);
    expect(canSubscribe(ent({}))).toBe(false);
    expect(canSubscribe(ent({ source: 'play' }))).toBe(false);
    expect(canSubscribe(ent({ source: 'grant', status: null }))).toBe(false);
    // Cancelled but still in the paid period: wait until it ends rather than pay twice.
    expect(canSubscribe(ent({ status: 'cancelled', cancelAtPeriodEnd: true }))).toBe(false);
    expect(canSubscribe(ent({ tier: 'free', status: 'expired' }))).toBe(true);
  });
});

describe('checkout', () => {
  it('builds widget options with the subscription and prefill, and no amount', () => {
    const o = checkoutOptions({
      keyId: 'rzp_test_x',
      subscriptionId: 'sub_123',
      description: 'Premium · monthly',
      email: 'a@example.com',
      name: null,
      locale: 'hi',
    });
    expect(o).toMatchObject({ key: 'rzp_test_x', subscription_id: 'sub_123', name: 'NutriX' });
    expect(o.prefill).toEqual({ email: 'a@example.com' });
    expect(o).not.toHaveProperty('amount');
  });
  it('accepts only a complete success payload', () => {
    const ok = { razorpay_payment_id: 'pay_1', razorpay_subscription_id: 'sub_1', razorpay_signature: 'sig' };
    expect(isCheckoutSuccess(ok)).toBe(true);
    expect(isCheckoutSuccess({ ...ok, razorpay_signature: '' })).toBe(false);
    expect(isCheckoutSuccess({ razorpay_payment_id: 'pay_1' })).toBe(false);
    expect(isCheckoutSuccess('nope')).toBe(false);
    expect(isCheckoutSuccess({ ...ok, razorpay_signature: 'x'.repeat(500) })).toBe(false);
  });
});
