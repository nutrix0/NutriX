import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { reconcileAll } from '@/actions/billing';
import { AdminForm, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { date, dateTime, humanize, rupees } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Billing' };

type Q = {
  tab?: string;
  provider?: string;
  status?: string;
  planId?: string;
  userId?: string;
  from?: string;
  to?: string;
  cursor?: string;
};
const SUB_STATUSES = ['pending', 'active', 'grace', 'on_hold', 'paused', 'cancelled', 'expired', 'replaced'] as const;
const PAY_STATUSES = ['captured', 'failed', 'refunded', 'partially_refunded'] as const;

export default async function BillingPage({ searchParams }: { searchParams: Promise<Q> }) {
  const me = await getMe();
  if (!can(me.permissions, 'subscriptions:read')) return <Forbidden section="Billing" />;
  const p = await searchParams;
  const tab = p.tab === 'payments' ? 'payments' : 'subscriptions';
  const provider: 'razorpay' | 'play' | undefined =
    p.provider === 'razorpay' || p.provider === 'play' ? p.provider : undefined;
  const common = {
    ...(provider ? { provider } : {}),
    ...(p.userId ? { userId: p.userId } : {}),
    ...(p.cursor ? { cursor: p.cursor } : {}),
    limit: 50,
  };

  const tabs = (
    <nav className="tabs" aria-label="Billing">
      {(['subscriptions', 'payments'] as const).map((t) => (
        <Link
          key={t}
          href={`/billing?tab=${t}${p.userId ? `&userId=${p.userId}` : ''}`}
          aria-current={tab === t ? 'page' : undefined}
        >
          {humanize(t)}
        </Link>
      ))}
    </nav>
  );
  const filters = (statuses: readonly string[]) => (
    <form className="filters" aria-label="Filter">
      <input type="hidden" name="tab" value={tab} />
      <div className="field">
        <label htmlFor="provider">Store</label>
        <select id="provider" name="provider" defaultValue={provider ?? ''}>
          <option value="">Any</option>
          <option value="razorpay">Razorpay (web)</option>
          <option value="play">Google Play</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={p.status ?? ''}>
          <option value="">Any</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
      </div>
      {tab === 'subscriptions' ? (
        <div className="field">
          <label htmlFor="planId">Plan</label>
          <select id="planId" name="planId" defaultValue={p.planId ?? ''}>
            <option value="">Any</option>
            <option value="premium_monthly">Monthly</option>
            <option value="premium_yearly">Yearly</option>
          </select>
        </div>
      ) : (
        <>
          <div className="field">
            <label htmlFor="from">Paid from</label>
            <input id="from" name="from" type="date" defaultValue={p.from} />
          </div>
          <div className="field">
            <label htmlFor="to">to</label>
            <input id="to" name="to" type="date" defaultValue={p.to} />
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor="userId">User id</label>
        <input id="userId" name="userId" defaultValue={p.userId} className="mono" />
      </div>
      <button className="btn" type="submit">
        Filter
      </button>
      <Link className="btn-ghost" href={`/billing?tab=${tab}`}>
        Clear
      </Link>
    </form>
  );

  if (tab === 'payments') {
    const status = (PAY_STATUSES as readonly string[]).includes(p.status ?? '')
      ? (p.status as (typeof PAY_STATUSES)[number])
      : undefined;
    const res = await authed(
      (api) =>
        api
          .GET('/v1/admin/payments', {
            params: {
              query: {
                ...common,
                ...(status ? { status } : {}),
                ...(p.from ? { from: new Date(`${p.from}T00:00:00+05:30`).toISOString() } : {}),
                ...(p.to ? { to: new Date(`${p.to}T23:59:59+05:30`).toISOString() } : {}),
              },
            },
          })
          .then(data),
      '/billing?tab=payments',
    );
    return (
      <>
        <PageHead
          eyebrow="Billing"
          title="Payments"
          lede="Every payment from Razorpay (web) and Google Play. Razorpay payments can be refunded here; Play refunds are made in Play Console."
        />
        {tabs}
        {filters(PAY_STATUSES)}
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Paid</th>
                <th>Store</th>
                <th>Plan</th>
                <th className="num">Amount</th>
                <th className="num">Refunded</th>
                <th>Status</th>
                <th>Receipt</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {res.items.map((x) => (
                <tr key={x.id}>
                  <td className="nowrap">
                    <Link className="row-link" href={`/billing/payments/${x.id}`}>
                      {dateTime(x.paidAt)}
                    </Link>
                  </td>
                  <td>{x.provider === 'play' ? 'Google Play' : 'Razorpay'}</td>
                  <td>{humanize(x.planId)}</td>
                  <td className="num">{rupees(x.amountPaise, { exact: true })}</td>
                  <td className="num">{x.refundedPaise ? rupees(x.refundedPaise, { exact: true }) : '—'}</td>
                  <td>
                    <Status value={x.status} />
                  </td>
                  <td className="mono small">{x.receiptNumber ?? '—'}</td>
                  <td>
                    {x.userId ? (
                      <Link href={`/users/${x.userId}`} className="mono small">
                        {x.userId.slice(-8)}
                      </Link>
                    ) : (
                      <span className="muted">erased</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {res.items.length === 0 ? <p className="empty">No payments match.</p> : null}
        </div>
        <Pager basePath="/billing" params={{ ...p, tab }} nextCursor={res.nextCursor} count={res.items.length} />
      </>
    );
  }

  const status = (SUB_STATUSES as readonly string[]).includes(p.status ?? '')
    ? (p.status as (typeof SUB_STATUSES)[number])
    : undefined;
  const planId = p.planId === 'premium_monthly' || p.planId === 'premium_yearly' ? p.planId : undefined;
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/subscriptions', {
          params: { query: { ...common, ...(status ? { status } : {}), ...(planId ? { planId } : {}) } },
        })
        .then(data),
    '/billing',
  );
  return (
    <>
      <PageHead
        eyebrow="Billing"
        title="Subscriptions"
        lede="Razorpay and Google Play subscriptions. State is always re-fetched from the store; test purchases are marked."
        actions={
          can(me.permissions, 'subscriptions:refund') ? (
            <AdminForm
              action={reconcileAll}
              confirm="Re-check every active subscription with its store now?"
              showSuccess
            >
              <input type="hidden" name="reason" value="Manual reconcile from the dashboard" />
              <Submit variant="btn-secondary">Reconcile all now</Submit>
            </AdminForm>
          ) : null
        }
      />
      {tabs}
      {filters(SUB_STATUSES)}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Started</th>
              <th>Store</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Period ends</th>
              <th>Renews</th>
              <th>User</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((x) => (
              <tr key={x.id}>
                <td className="nowrap">
                  <Link className="row-link" href={`/billing/subscriptions/${x.id}`}>
                    {date(x.startedAt ?? x.createdAt)}
                  </Link>
                  {x.testPurchase ? (
                    <span className="pill amber" style={{ marginLeft: 6 }}>
                      test
                    </span>
                  ) : null}
                </td>
                <td>{x.provider === 'play' ? 'Google Play' : 'Razorpay'}</td>
                <td>{humanize(x.planId)}</td>
                <td>
                  <Status value={x.status} />
                </td>
                <td className="nowrap">{date(x.currentPeriodEnd)}</td>
                <td>{x.cancelAtPeriodEnd ? 'No (cancelled)' : x.autoRenewing ? 'Yes' : 'No'}</td>
                <td>
                  {x.userId ? (
                    <Link href={`/users/${x.userId}`} className="mono small">
                      {x.userId.slice(-8)}
                    </Link>
                  ) : (
                    <span className="muted">erased</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">No subscriptions match.</p> : null}
      </div>
      <Pager basePath="/billing" params={{ ...p, tab }} nextCursor={res.nextCursor} count={res.items.length} />
    </>
  );
}
