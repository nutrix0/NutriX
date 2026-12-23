/** Billing and ads endpoints through the shared, typed client (auth, refresh, locale, problem+json errors). */
import { ApiError, data } from '@nutrix/api';
import { api } from '@/api/client';
import type { AdsConfig, Entitlement, PlansResponse } from './types';

export async function fetchPlans(): Promise<PlansResponse> {
  return data(await api.GET('/v1/billing/plans'));
}

export async function fetchEntitlement(): Promise<Entitlement> {
  return data(await api.GET('/v1/billing/entitlement'));
}

export async function fetchAdsConfig(): Promise<AdsConfig> {
  return data(await api.GET('/v1/ads/config'));
}

/**
 * Sends a Play purchase token for verification. The server checks it with Google, links it to this account and
 * acknowledges it; only then may the app finish the transaction.
 */
export async function verifyPlayPurchase(input: { productId: string; purchaseToken: string }): Promise<Entitlement> {
  return data(
    await api.POST('/v1/billing/play/purchases', {
      body: { productId: input.productId, purchaseToken: input.purchaseToken },
    }),
  );
}

/** The server can't verify Play purchases yet (no service account) — show "coming soon", not an error. */
export const isPlayUnavailable = (err: unknown): boolean => err instanceof ApiError && err.status === 503;
