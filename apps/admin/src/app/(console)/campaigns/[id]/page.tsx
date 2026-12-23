import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { cancelCampaign, scheduleCampaign } from '@/actions/campaigns';
import { AdminForm, FieldError, Submit } from '@/components/AdminForm';
import { CampaignForm } from '@/components/CampaignForm';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, num } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Campaign' };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!can(me.permissions, 'users:write')) return <Forbidden section="Campaigns" />;
  const c = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/campaigns/{id}', { params: { path: { id } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, `/campaigns/${id}`);
  const draft = c.status === 'draft';
  return (
    <>
      <PageHead
        crumbs={[{ href: '/campaigns', label: 'Campaigns' }]}
        title={c.name}
        lede={
          <>
            <Status value={c.status} />
            {c.scheduledFor ? ` · scheduled for ${dateTime(c.scheduledFor)}` : ''}
            {c.startedAt ? ` · started ${dateTime(c.startedAt)}` : ''}
            {c.finishedAt ? ` · finished ${dateTime(c.finishedAt)}` : ''}
          </>
        }
      />
      {c.error ? <Notice tone="danger" title="The send failed.">{` ${c.error}`}</Notice> : null}
      <div className="grid-main-side" style={{ marginTop: 12 }}>
        <CampaignForm campaign={c as Parameters<typeof CampaignForm>[0]['campaign']} readOnly={!draft} />
        <aside className="stack">
          <section className="card">
            <h3>Delivery</h3>
            <dl className="facts">
              <dt>Targeted</dt>
              <dd>{num(c.counts.targeted)}</dd>
              <dt>Inbox items</dt>
              <dd>{num(c.counts.inbox)}</dd>
              <dt>Pushes</dt>
              <dd>{num(c.counts.push)}</dd>
              <dt>Skipped</dt>
              <dd>{num(c.counts.skipped)}</dd>
            </dl>
          </section>
          {draft ? (
            <section className="card">
              <h3>Send</h3>
              <AdminForm
                action={scheduleCampaign.bind(null, c.id)}
                confirm="Schedule this campaign? It goes to everyone in the segment."
                className="stack-sm"
              >
                <div className="field">
                  <label htmlFor="scheduledFor">At (India time; empty = now)</label>
                  <input id="scheduledFor" name="scheduledFor" type="datetime-local" />
                  <FieldError name="scheduledFor" />
                </div>
                <Submit>Schedule</Submit>
              </AdminForm>
            </section>
          ) : null}
          {c.status === 'scheduled' || c.status === 'sending' ? (
            <section className="card">
              <h3>Stop</h3>
              <p className="muted small" style={{ marginBottom: 8 }}>
                Stops between batches. People who already got it keep it.
              </p>
              <AdminForm action={cancelCampaign.bind(null, c.id)} confirm="Cancel this campaign?">
                <Submit variant="btn-danger">Cancel campaign</Submit>
              </AdminForm>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
