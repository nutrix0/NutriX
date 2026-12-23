'use server';

import { ApiError, data } from '@nutrix/api';
import { refresh } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import type { StartResult, VerifyResult } from '@/components/billing/Checkout';
import { getDict } from '@/i18n';
import { appErrorMessage } from '@/lib/api-errors';
import { sessionApi } from '@/lib/auth/session';
import { isCheckoutSuccess, isPlanId } from '@/lib/billing';
import type { FormState } from '@/lib/form-state';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { idempotencyKey } from '@/lib/ulid';

const loc = (value: string): Locale => (isLocale(value) ? value : 'en');

/** Ends the request at sign-in when the session is gone; otherwise a readable message. */
function message(locale: Locale, err: unknown): string {
  unstable_rethrow(err);
  if (err instanceof ApiError && err.status === 401) redirect(localePath(locale, '/app/session-ended'));
  const d = getDict(locale);
  if (err instanceof ApiError && err.code === 'ALREADY_SUBSCRIBED') return d.app.billing.checkout.alreadyPremium;
  if (err instanceof ApiError && err.code === 'INVALID_SIGNATURE') return d.app.billing.checkout.failedGeneric;
  if (err instanceof ApiError && err.status === 503) return d.app.billing.unavailable;
  if (err instanceof ApiError && err.code === 'RATE_LIMITED') return d.auth.errors.rateLimited;
  return appErrorMessage(err, d);
}

/**
 * Creates (or reuses) a Razorpay subscription for the plan and returns what the checkout widget
 * needs. The amount is never sent from here: the server owns the price.
 */
export async function startCheckout(localeArg: string, planArg: string): Promise<StartResult> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  if (!isPlanId(planArg)) return { ok: false, message: d.app.billing.checkout.unknownPlan };
  try {
    const api = await sessionApi(locale);
    // The API reuses a recent unpaid subscription for the same plan, so retries don't pile up.
    const res = data(
      await api.POST('/v1/billing/razorpay/subscriptions', {
        params: { header: { 'idempotency-key': idempotencyKey() } },
        body: { planId: planArg },
      }),
    );
    return {
      ok: true,
      keyId: res.keyId,
      subscriptionId: res.subscriptionId,
      email: res.prefill.email,
      name: null,
      description: res.description,
    };
  } catch (err) {
    return { ok: false, message: message(locale, err) };
  }
}

/** Sends Razorpay's payment response to the API, which checks the signature before granting Premium. */
export async function verifyCheckout(localeArg: string, payment: unknown): Promise<VerifyResult> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  if (!isCheckoutSuccess(payment)) return { ok: false, message: d.app.billing.checkout.failedGeneric };
  try {
    const api = await sessionApi(locale);
    const res = data(
      await api.POST('/v1/billing/razorpay/verify', {
        body: {
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_subscription_id: payment.razorpay_subscription_id,
          razorpay_signature: payment.razorpay_signature,
        },
      }),
    );
    return { ok: true, state: res.tier === 'premium' ? 'active' : 'pending' };
  } catch (err) {
    return { ok: false, message: message(locale, err) };
  }
}

/** Cancels the web subscription at the end of the paid period. */
export async function cancelSubscription(localeArg: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  try {
    const api = await sessionApi(locale);
    await api.POST('/v1/billing/razorpay/cancel', { body: { atPeriodEnd: true } });
  } catch (err) {
    return { status: 'error', message: message(locale, err) };
  }
  refresh();
  return { status: 'success', message: getDict(locale).app.billing.cancelled };
}
