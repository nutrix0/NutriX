import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { refundPayment } from '@/actions/billing';
import { AdminForm, FieldError, ReasonField, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, humanize, rupees } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Payment' };

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!can(me.permissions, 'subscriptions:read')) return <Forbidden section="Billing" />;
  const x = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/payments/{id}', { params: { path: { id } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, `/billing/payments/${id}`);
  const canRefund =
    can(me.permissions, 'subscriptions:refund') && x.provider === 'razorpay' && x.refundablePaise >= 100;
  return (
    <>
      <PageHead
        crumbs={[
          { href: '/billing?tab=payments', label: 'Payments' },
          ...(x.subscriptionId ? [{ href: `/billing/subscriptions/${x.subscriptionId}`, label: 'Subscription' }] : []),
        ]}
        title={rupees(x.amountPaise, { exact: true })}
        lede={
          <>
            <Status value={x.status} /> · {x.provider === 'play' ? 'Google Play' : 'Razorpay'} · {humanize(x.planId)} ·
            paid {dateTime(x.paidAt)}
          </>
        }
      />
      <div className="grid-main-side">
        <section className="card">
          <h2>Details</h2>
          <dl className="facts">
            <dt>User</dt>
            <dd>
              {x.userId ? (
                <Link href={`/users/${x.userId}`} className="mono">
                  {x.userId}
                </Link>
              ) : (
                'Account erased'
              )}
            </dd>
            <dt>Store payment id</dt>
            <dd className="mono small">{x.externalId}</dd>
            <dt>Method</dt>
            <dd>{humanize(x.method)}</dd>
            <dt>Receipt</dt>
            <dd className="mono">{x.receiptNumber ?? '—'}</dd>
            <dt>Refunded</dt>
            <dd>{rupees(x.refundedPaise, { exact: true })}</dd>
            <dt>Still refundable</dt>
            <dd>{rupees(x.refundablePaise, { exact: true })}</dd>
            {x.failureReason ? (
              <>
                <dt>Failure</dt>
                <dd className="error-text">{x.failureReason}</dd>
              </>
            ) : null}
          </dl>
        </section>
        <aside className="stack">
          {canRefund ? (
            <section className="card">
              <h3>Refund</h3>
              <p className="muted small" style={{ marginBottom: 8 }}>
                Refunds through Razorpay. Needs a fresh authenticator code. Leave the amount blank to refund everything
                that’s left.
              </p>
              <AdminForm
                action={refundPayment.bind(null, x.id, x.refundablePaise)}
                confirm="Send this refund to Razorpay? It can’t be undone."
                className="stack-sm"
              >
                <div className="field">
                  <label htmlFor="amount">Amount in ₹ (optional)</label>
                  <input
                    id="amount"
                    name="amount"
                    type="number"
                    min={1}
                    max={x.refundablePaise / 100}
                    step={0.01}
                    placeholder={`up to ${x.refundablePaise / 100}`}
                  />
                  <FieldError name="amount" />
                </div>
                <ReasonField placeholder="e.g. Charged twice, ticket #88" />
                <Submit variant="btn-danger">Refund</Submit>
              </AdminForm>
            </section>
          ) : x.provider === 'play' ? (
            <Notice>
              Google Play payments are refunded in Play Console. The subscription updates here when Google notifies us.
            </Notice>
          ) : null}
        </aside>
      </div>
    </>
  );
}
