/**
 * Billing and ads types, from the generated API schema. The server is the source of truth for who is premium
 * (a Play purchase, a website subscription or a grant all count) and for where ads may appear.
 */
import type { Schemas } from '@nutrix/api';

export type PlansResponse = Schemas['BillingPlans'];
export type Plan = PlansResponse['plans'][number];
export type PlanId = Plan['id'];
export type Benefit = PlansResponse['benefits'][number];
export type Entitlement = Schemas['Entitlement'];
export type EntitlementStatus = NonNullable<Entitlement['status']>;
export type TierFeatures = Schemas['TierFeatures'];
export type AdsConfig = Schemas['AdsConfig'];
export type AdPlacementKey = keyof AdsConfig['placements'];
/** The entitlement summary carried by GET /v1/me (enough to know premium before the full answer arrives). */
export type MeEntitlement = Schemas['Me']['entitlement'];

/** Free tier, as the server describes it, for when nothing better is known (offline, first launch). */
export const FREE_FEATURES: TierFeatures = {
  adFree: false,
  aiCoachDailyMessages: 0,
  aiCoachMonthlyMessages: 0,
  aiMealPlansPerWeek: 0,
  aiWorkoutPlansPerWeek: 0,
  weeklyAiAnalysis: false,
};

export const FREE_ENTITLEMENT: Entitlement = {
  tier: 'free',
  source: null,
  status: null,
  planId: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  graceUntil: null,
  features: FREE_FEATURES,
  playAccountId: '',
  pendingCheckout: null,
};

/** Builds a full entitlement from the Me summary (offline fallback before a full answer was ever cached). */
export function entitlementFromMe(me: MeEntitlement | undefined): Entitlement | null {
  if (!me) return null;
  const premium = me.tier === 'premium';
  return {
    ...FREE_ENTITLEMENT,
    tier: me.tier,
    status: me.status,
    planId: me.planId,
    currentPeriodEnd: me.currentPeriodEnd,
    cancelAtPeriodEnd: me.cancelAtPeriodEnd,
    features: { ...FREE_FEATURES, adFree: premium },
  };
}

/** Loose shape check for an entitlement read back from the offline cache (older app versions wrote others). */
export const looksLikeEntitlement = (v: unknown): v is Entitlement =>
  typeof v === 'object' &&
  v !== null &&
  ((v as Entitlement).tier === 'free' || (v as Entitlement).tier === 'premium') &&
  typeof (v as Entitlement).features === 'object' &&
  (v as Entitlement).features !== null;

/** App screens that may carry an ad, and the server placement each uses. */
export const AD_PLACEMENTS = {
  today: 'today_banner',
  progress: 'progress_native',
  diet: 'diet_banner',
} as const satisfies Record<string, AdPlacementKey>;
export type AdScreen = keyof typeof AD_PLACEMENTS;
/** Screens where ads are never shown, whatever the server says (it may block more: `blockedScreens`). */
export const NO_AD_SCREENS = ['workout', 'onboarding', 'health', 'coach', 'privacy', 'premium', 'auth'] as const;
