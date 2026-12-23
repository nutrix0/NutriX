'use server';

import { adminAction } from '@/lib/action';
import { reasonOf, str, type ActionResult } from '@/lib/action-result';

/** Full refund when the amount is blank; otherwise rupees (≥ ₹1, at most what's refundable). */
export async function refundPayment(id: string, refundablePaise: number, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  const raw = str(form, 'amount');
  let amountPaise: number | undefined;
  if (raw) {
    const rupees = Number(raw);
    if (!Number.isFinite(rupees) || rupees < 1)
      return {
        status: 'error',
        message: 'Refund at least ₹1, or leave the amount blank for a full refund.',
        fields: { amount: 'At least ₹1' },
      };
    amountPaise = Math.round(rupees * 100);
    if (amountPaise > refundablePaise)
      return {
        status: 'error',
        message: `At most ₹${refundablePaise / 100} can still be refunded.`,
        fields: { amount: 'Too much' },
      };
  }
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/payments/{id}/refund', {
          params: { path: { id } },
          body: { reason, ...(amountPaise ? { amountPaise } : {}) },
        })
        .then(() => {}),
    {
      revalidate: [`/billing/payments/${id}`, '/billing'],
      message: 'Refund requested from Razorpay. It shows as refunded once Razorpay confirms.',
    },
  );
}

export async function reconcileSubscription(id: string, form: FormData): Promise<ActionResult> {
  const reason = str(form, 'reason') || undefined;
  return adminAction(
    (api) =>
      api.POST('/v1/admin/subscriptions/{id}/reconcile', { params: { path: { id } }, body: { reason } }).then(() => {}),
    { revalidate: [`/billing/subscriptions/${id}`], message: 'Re-fetched from the store.' },
  );
}

export async function reconcileAll(form: FormData): Promise<ActionResult> {
  const reason = str(form, 'reason') || undefined;
  return adminAction(
    async (api) => {
      const res = await api.POST('/v1/admin/billing/reconcile', { body: { reason } });
      return { message: `Checked ${res.data?.checked ?? 0} subscription(s); ${res.data?.failed ?? 0} failed.` };
    },
    { revalidate: ['/billing'] },
  );
}
