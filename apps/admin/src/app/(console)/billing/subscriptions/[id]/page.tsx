import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { reconcileSubscription } from '@/actions/billing';
import { AdminForm, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { date, dateTime, humanize, rupees } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Subscription' };

export default async function SubscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!can(me.permissions, 'subscriptions:read')) return <Forbidden section="Billing" />;
  const s = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/subscriptions/{id}', { params: { path: { id } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, `/billing/subscriptions/${id}`);
  return (
    <>
      <PageHead
        crumbs={[{ href: '/billing', label: 'Billing' }]}
        title={`${humanize(s.planId)} · ${s.provider === 'play' ? 'Google Play' : 'Razorpay'}`}
        lede={
          <>
            <Status value={s.status} /> {s.testPurchase ? <span className="pill amber">test purchase</span> : null} ·
            store status <code>{s.providerStatus}</code> · last synced {dateTime(s.lastSyncedAt)}
          </>
        }
        actions={
          can(me.permissions, 'subscriptions:refund') ? (
            <AdminForm action={reconcileSubscription.bind(null, s.id)}>
              <input type="hidden" name="reason" value="Manual reconcile from the dashboard" />
              <Submit variant="btn-secondary">Re-fetch from store</Submit>
            </AdminForm>
          ) : null
        }
      />
      <div className="grid-2">
        <section className="card">
          <h2>Details</h2>
          <dl className="facts">
            <dt>User</dt>
            <dd>
              {s.userId ? (
                <Link href={`/users/${s.userId}`} className="mono">
                  {s.userId}
                </Link>
              ) : (
                'Account erased'
              )}
            </dd>
            <dt>Store id</dt>
            <dd className="mono small">{s.externalId}</dd>
            <dt>Started</dt>
            <dd>{dateTime(s.startedAt)}</dd>
            <dt>Current period</dt>
            <dd>
              {date(s.currentPeriodStart)} – {date(s.currentPeriodEnd)}
            </dd>
            <dt>Renews</dt>
            <dd>{s.cancelAtPeriodEnd ? 'No: cancelled at period end' : s.autoRenewing ? 'Yes' : 'No'}</dd>
            <dt>Grace until</dt>
            <dd>{dateTime(s.graceUntil)}</dd>
            <dt>Ended</dt>
            <dd>{dateTime(s.endedAt)}</dd>
          </dl>
        </section>
        <section className="card">
          <h2>Store events</h2>
          {s.events.length ? (
            <div className="table-wrap" style={{ maxHeight: 320 }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Received</th>
                    <th>Event</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {s.events.map((e) => (
                    <tr key={e.id}>
                      <td className="nowrap">{dateTime(e.receivedAt)}</td>
                      <td className="mono small">{e.type}</td>
                      <td>
                        {humanize(e.state)}
                        {e.error ? <div className="error-text">{e.error}</div> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">
              No webhook events (Razorpay can’t reach a development machine; the 6-hourly reconcile keeps state
              current).
            </p>
          )}
        </section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>Payments</h2>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Paid</th>
                <th className="num">Amount</th>
                <th className="num">Refunded</th>
                <th>Status</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              {s.payments.map((x) => (
                <tr key={x.id}>
                  <td>
                    <Link className="row-link" href={`/billing/payments/${x.id}`}>
                      {dateTime(x.paidAt)}
                    </Link>
                  </td>
                  <td className="num">{rupees(x.amountPaise, { exact: true })}</td>
                  <td className="num">{x.refundedPaise ? rupees(x.refundedPaise, { exact: true }) : '—'}</td>
                  <td>
                    <Status value={x.status} />
                  </td>
                  <td>{humanize(x.method)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.payments.length === 0 ? <p className="empty">No payments yet.</p> : null}
        </div>
      </section>
    </>
  );
}
