import 'server-only';
import { data, type Schemas } from '@nutrix/api';
import { cache } from 'react';
import { authed } from './auth/session';
import type { EntitlementView, PlanId } from './billing';
import type { Locale } from './locale';
import { publicApi } from './public-api';

/** One plan as the pricing page and checkout show it. */
export interface PlanView {
  id: PlanId;
  period: 'monthly' | 'yearly';
  amountPaise: number;
  savingsPercent: number;
  name: string;
}

export interface BenefitView {
  key: string;
  text: string;
  /** false: part of Premium once the feature is switched on (the AI features are off for now). */
  available: boolean;
}

export interface PlansView {
  plans: PlanView[];
  benefits: BenefitView[];
  taxNote: string;
  /** Whether web checkout (Razorpay) is configured for every plan. */
  webCheckout: boolean;
}

export type Entitlement = Schemas['Entitlement'];
export type Payment = Schemas['Payment'];

/** Plans and prices, cached for five minutes like the API's own Cache-Control. */
export async function getPlans(locale: Locale): Promise<PlansView | null> {
  try {
    const res = data(await publicApi(locale, 300).GET('/v1/billing/plans'));
    return {
      plans: res.plans.map((p) => ({
        id: p.id,
        period: p.period,
        amountPaise: p.amountPaise,
        savingsPercent: p.savingsPercent,
        name: p.name[locale],
      })),
      benefits: res.benefits.map((b) => ({ key: b.key, text: b[locale], available: b.available })),
      taxNote: res.taxNote[locale],
      webCheckout: res.plans.length > 0 && res.plans.every((p) => p.providers.razorpay.available),
    };
  } catch {
    // Pricing still renders (without buy buttons) if billing can't be reached.
    return null;
  }
}

/** The signed-in person's entitlement, fetched once per request. */
export const getEntitlement = cache(async (locale: Locale): Promise<Entitlement & EntitlementView> =>
  authed(locale, async (api) => data(await api.GET('/v1/billing/entitlement'))),
);

export async function listPayments(locale: Locale): Promise<Payment[]> {
  return authed(locale, async (api) => data(await api.GET('/v1/billing/payments')).items, '/app/billing');
}
