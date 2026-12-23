import type { Metadata } from 'next';
import { Notice, PageHead } from '@/components/PageHead';
import { RecoveryCodes } from '@/components/RecoveryCodes';
import { getMe } from '@/lib/auth/session';
import { dateTime, humanize, isFuture } from '@/lib/format';

export const metadata: Metadata = { title: 'My account' };

export default async function AccountPage() {
  const me = await getMe('/account');
  return (
    <>
      <PageHead
        eyebrow="My account"
        title={me.email}
        lede={`${humanize(me.role)} · ${me.permissions.length} permissions`}
      />
      <div className="grid-2">
        <section className="card">
          <h2>This session</h2>
          <dl className="facts">
            <dt>Ends at the latest</dt>
            <dd>{dateTime(me.sessionExpiresAt)}</dd>
            <dt>Idle timeout</dt>
            <dd>{Math.round(me.idleTimeoutSec / 60)} minutes</dd>
            <dt>Code confirmed until</dt>
            <dd>
              {isFuture(me.stepUpValidUntil) ? dateTime(me.stepUpValidUntil) : 'Not now (sensitive actions will ask)'}
            </dd>
          </dl>
        </section>
        <section className="card stack-sm">
          <h2>Recovery codes</h2>
          {me.recoveryCodesRemaining <= 2 ? (
            <Notice tone="warning">
              Only {me.recoveryCodesRemaining} left. Make new ones so you don’t get locked out.
            </Notice>
          ) : (
            <p className="muted">{me.recoveryCodesRemaining} unused codes left.</p>
          )}
          <RecoveryCodes />
        </section>
        <section className="card">
          <h2>What you can do</h2>
          <ul className="checks" style={{ listStyle: 'none', padding: 0 }}>
            {me.permissions.map((p) => (
              <li key={p} className="pill">
                {p}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
