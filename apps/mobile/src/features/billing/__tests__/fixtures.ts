/** Contract-shaped sample data (as GET /v1/billing/plans and friends return it), shared by the billing tests. */
import { FREE_ENTITLEMENT, type AdsConfig, type Entitlement, type Plan, type PlansResponse } from '../types';

export function plan(id: Plan['id'], playAvailable = true): Plan {
  const monthly = id === 'premium_monthly';
  return {
    id,
    period: monthly ? 'monthly' : 'yearly',
    amountPaise: monthly ? 2900 : 24900,
    currency: 'INR',
    perMonthPaise: monthly ? 2900 : 2075,
    savingsPercent: monthly ? 0 : 28,
    name: monthly
      ? { en: 'Premium · monthly', hi: 'प्रीमियम · मासिक' }
      : { en: 'Premium · yearly', hi: 'प्रीमियम · वार्षिक' },
    providers: {
      razorpay: { available: true },
      play: { available: playAvailable, productId: 'nutrix_premium', basePlanId: monthly ? 'monthly' : 'yearly' },
    },
  };
}

export function plansResponse(playAvailable = true): PlansResponse {
  return {
    currency: 'INR',
    plans: [plan('premium_monthly', playAvailable), plan('premium_yearly', playAvailable)],
    highlightPlanId: null,
    benefits: [
      { key: 'ad_free', available: true, en: 'No ads anywhere', hi: 'कहीं कोई विज्ञापन नहीं' },
      { key: 'ai_coach', available: false, en: 'AI coach: up to 30 messages a day', hi: 'AI कोच: रोज़ 30 संदेश तक' },
      {
        key: 'support_development',
        available: true,
        en: 'Supports an independent Indian fitness app',
        hi: 'एक स्वतंत्र भारतीय फ़िटनेस ऐप को सहयोग',
      },
    ],
    taxNote: { en: 'Prices include GST.', hi: 'कीमतों में GST शामिल है।' },
  };
}

export const premiumEntitlement = (over: Partial<Entitlement> = {}): Entitlement => ({
  ...FREE_ENTITLEMENT,
  tier: 'premium',
  status: 'active',
  source: 'play',
  planId: 'premium_yearly',
  currentPeriodEnd: '2027-12-23T00:00:00.000Z',
  cancelAtPeriodEnd: false,
  features: {
    adFree: true,
    aiCoachDailyMessages: 30,
    aiCoachMonthlyMessages: 400,
    aiMealPlansPerWeek: 4,
    aiWorkoutPlansPerWeek: 1,
    weeklyAiAnalysis: true,
  },
  playAccountId: 'a'.repeat(64),
  ...over,
});

const placement = (enabled = true) => ({ enabled, format: 'banner' as const, unitId: null });
export const adsConfig = (over: Partial<AdsConfig> = {}): AdsConfig => ({
  enabled: true,
  reason: null,
  provider: 'admob',
  testMode: false,
  nonPersonalizedOnly: true,
  placements: {
    today_banner: placement(),
    progress_native: { ...placement(), format: 'native' },
    diet_banner: placement(),
    workout_history_banner: placement(),
  },
  blockedScreens: [],
  frequency: { maxPerScreen: 1, minRefreshSeconds: 60, interstitials: false },
  rewarded: { enabled: false, unitId: null },
  ...over,
});
