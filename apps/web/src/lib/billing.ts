import { intlLocale, type Locale } from './locale';

/**
 * Billing helpers shared by the pricing page, checkout and the billing page. Pure functions only:
 * the API calls live in `billing-api.ts` (server) and the Razorpay widget in the checkout component.
 */

export const PLAN_IDS = ['premium_monthly', 'premium_yearly'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const isPlanId = (value: unknown): value is PlanId =>
  typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);

/** Amount in paise → "₹29" (whole rupees) or "₹29.50". */
export function rupees(locale: Locale, paise: number): string {
  const whole = paise % 100 === 0;
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(paise / 100);
}

/** Razorpay test keys start with `rzp_test_`; payments made with them never move money. */
export const isTestKey = (keyId: string | null | undefined): boolean =>
  typeof keyId === 'string' && keyId.startsWith('rzp_test_');

/** How much cheaper a year is than twelve months, in whole percent (₹249 vs 12 × ₹29 → 28). */
export function yearlySavingPct(monthlyPaise: number, yearlyPaise: number): number {
  if (monthlyPaise <= 0) return 0;
  return Math.max(0, Math.floor((1 - yearlyPaise / (monthlyPaise * 12)) * 100));
}

/** The parts of an entitlement the web UI reads. */
export interface EntitlementView {
  tier: 'free' | 'premium';
  /** Where Premium comes from: a Razorpay (web) or Google Play subscription, or a grant. */
  source: 'razorpay' | 'play' | 'grant' | null;
  status: SubscriptionStatus | null;
  planId?: PlanId | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  graceUntil: string | null;
}

/** The API's normalised subscription states (the same for Razorpay and Google Play). */
export const SUBSCRIPTION_STATUSES = [
  'pending',
  'active',
  'grace',
  'on_hold',
  'paused',
  'cancelled',
  'expired',
  'replaced',
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export type BannerKind = 'grace' | 'on_hold' | 'paused' | 'pending' | 'cancel_scheduled' | 'expired';

export interface BillingBanner {
  kind: BannerKind;
  /** Date the banner refers to (access ends, grace ends), when known. */
  until: string | null;
  tone: 'danger' | 'warning' | 'success';
}

/** The one banner the billing page shows for a subscription's state, most urgent first. */
export function billingBanner(e: EntitlementView | null): BillingBanner | null {
  if (!e?.status) return null;
  switch (e.status) {
    case 'grace':
      return { kind: 'grace', until: e.graceUntil ?? e.currentPeriodEnd, tone: 'warning' };
    case 'on_hold':
      return { kind: 'on_hold', until: null, tone: 'danger' };
    case 'paused':
      return { kind: 'paused', until: null, tone: 'warning' };
    case 'pending':
      return { kind: 'pending', until: null, tone: 'warning' };
    case 'expired':
    case 'replaced':
      return e.tier === 'premium' ? null : { kind: 'expired', until: e.currentPeriodEnd, tone: 'warning' };
    case 'active':
    case 'cancelled':
      return e.cancelAtPeriodEnd || e.status === 'cancelled'
        ? { kind: 'cancel_scheduled', until: e.currentPeriodEnd, tone: 'warning' }
        : null;
  }
}

/** A paid subscription that will renew (or is trying to): deleting the account doesn't stop it by itself. */
export function hasRenewingSubscription(e: EntitlementView | null): boolean {
  if (!e || (e.source !== 'razorpay' && e.source !== 'play')) return false;
  if (e.cancelAtPeriodEnd) return false;
  return e.status === 'active' || e.status === 'grace' || e.status === 'on_hold' || e.status === 'paused';
}

/** Whether the person can cancel here: only web (Razorpay) subscriptions that still renew. */
export const canCancelOnWeb = (e: EntitlementView | null): boolean =>
  e?.source === 'razorpay' && hasRenewingSubscription(e);

/**
 * Whether to offer the checkout: only to people without Premium right now. Someone who cancelled
 * keeps Premium until the period ends and can subscribe again after that, so nobody pays twice
 * for the same days.
 */
export const canSubscribe = (e: EntitlementView | null): boolean => !e || e.tier === 'free';

/** Google Play's subscription centre, where Play subscriptions are managed. */
export const PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

/** What Razorpay's checkout returns after a successful subscription payment. */
export interface CheckoutSuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

export function isCheckoutSuccess(value: unknown): value is CheckoutSuccess {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const ok = (k: string) => typeof v[k] === 'string' && (v[k] as string).length > 0 && (v[k] as string).length < 200;
  return ok('razorpay_payment_id') && ok('razorpay_subscription_id') && ok('razorpay_signature');
}

/** Options for Razorpay's checkout widget (the handler and modal callbacks are added by the caller). */
export function checkoutOptions(input: {
  keyId: string;
  subscriptionId: string;
  description: string;
  email: string;
  name?: string | null;
  locale: Locale;
}) {
  return {
    key: input.keyId,
    subscription_id: input.subscriptionId,
    name: 'NutriX',
    description: input.description,
    prefill: { email: input.email, ...(input.name ? { name: input.name } : {}) },
    // Forest green, the brand's primary colour.
    theme: { color: '#1F4A37' },
    notes: { locale: input.locale },
    // The payment is confirmed by our server (signature check), never by this page alone.
    retry: { enabled: true },
  };
}
