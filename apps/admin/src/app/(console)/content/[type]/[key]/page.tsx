import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import {
  commentDraft,
  publishDraft,
  rejectDraft,
  restoreItem,
  retireItem,
  startDraft,
  submitDraft,
  withdrawDraft,
} from '@/actions/content';
import { AdminForm, FieldError, Submit } from '@/components/AdminForm';
import { ContentEditor } from '@/components/content/ContentEditor';
import { DiffView, type Change } from '@/components/content/DiffView';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { isContentType, itemName, TYPE_LABEL } from '@/lib/content-spec';
import { dateTime, humanize, relative } from '@/lib/format';
import { can } from '@/lib/permissions';
import type { Doc } from '@/lib/paths';

export const metadata: Metadata = { title: 'Content item' };
type Q = { view?: string; rev?: string; from?: string; to?: string };
const revParam = (v: string | undefined): 'live' | number | undefined =>
  v === 'live' ? 'live' : Number(v) > 0 ? Number(v) : undefined;

export default async function ContentItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string; key: string }>;
  searchParams: Promise<Q>;
}) {
  const { type, key } = await params;
  if (!isContentType(type)) notFound();
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const p = await searchParams;
  const base = `/content/${type}/${key}`;
  const item = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/content/{type}/{key}', { params: { path: { type, key } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, base);
  const { live, draft, history } = item;
  const label = TYPE_LABEL[type];
  const view = p.view === 'diff' ? 'diff' : p.view === 'history' ? 'history' : p.rev ? 'rev' : draft ? 'draft' : 'live';
  const name = itemName(draft?.data ?? live?.data) || key;
  const publisher = can(me.permissions, 'content:publish');
  const involved = !!draft && (draft.authorId === me.id || draft.editors.includes(me.id));
  const editable = !!draft && (draft.status === 'draft' || draft.status === 'rejected');

  const tabs: [string, string, boolean][] = [
    ['draft', `${base}`, !!draft],
    ['live', `${base}?view=live`, !!live],
    ['diff', `${base}?view=diff`, !!draft || history.length > 1],
    ['history', `${base}?view=history`, true],
  ];

  let body: React.ReactNode;
  if (view === 'diff') {
    const from = revParam(p.from);
    const to = revParam(p.to);
    const diff = await authed(
      (api) =>
        api
          .GET('/v1/admin/content/{type}/{key}/diff', {
            params: { path: { type, key }, query: { ...(from ? { from } : {}), ...(to ? { to } : {}) } },
          })
          .then(data),
      base,
    );
    const lbl = (v: unknown) => (v === 'live' ? 'Live' : v === 'draft' ? 'Draft' : `r${v}`);
    body = (
      <section className="card stack-sm">
        <form className="filters" aria-label="Compare revisions" style={{ marginBottom: 0 }}>
          <input type="hidden" name="view" value="diff" />
          <RevSelect id="from" label="From" value={p.from ?? 'live'} history={history} hasLive={!!live} />
          <RevSelect
            id="to"
            label="To"
            value={p.to ?? (draft ? String(draft.revision) : 'live')}
            history={history}
            hasLive={!!live}
          />
          <button className="btn-secondary" type="submit">
            Compare
          </button>
        </form>
        <DiffView changes={diff.changes as Change[]} fromLabel={lbl(diff.from)} toLabel={lbl(diff.to)} />
      </section>
    );
  } else if (view === 'history') {
    body = (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Revision</th>
              <th>Status</th>
              <th>Created</th>
              <th>Published</th>
              <th>Safety</th>
              <th>Compare</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.revision}>
                <td>
                  <Link className="row-link" href={`${base}?rev=${h.revision}`}>
                    r{h.revision}
                  </Link>
                  {h.baseRevision ? <span className="muted small"> from r{h.baseRevision}</span> : null}
                </td>
                <td>
                  <Status value={h.status} />
                </td>
                <td className="nowrap">{dateTime(h.createdAt)}</td>
                <td className="nowrap">{dateTime(h.publishedAt)}</td>
                <td>{h.safetyChanges.length ? h.safetyChanges.join('; ') : '—'}</td>
                <td>
                  {h.baseRevision ? (
                    <Link href={`${base}?view=diff&from=${h.baseRevision}&to=${h.revision}`}>vs r{h.baseRevision}</Link>
                  ) : live ? (
                    <Link href={`${base}?view=diff&from=live&to=${h.revision}`}>vs live</Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length === 0 ? (
          <p className="empty">No CMS revisions: this item came from the content import.</p>
        ) : null}
      </div>
    );
  } else if (view === 'rev') {
    const n = Number(p.rev);
    const rev = await authed(
      (api) =>
        api
          .GET('/v1/admin/content/{type}/{key}/revisions/{revision}', { params: { path: { type, key, revision: n } } })
          .then(data),
      base,
    );
    if (!rev) notFound();
    body = (
      <>
        <Notice>
          Revision r{rev.revision} ({humanize(rev.status)}), read-only.{' '}
          <Link href={`${base}?view=diff&from=live&to=${rev.revision}`}>Compare with live</Link>
        </Notice>
        <Timeline events={rev.events} me={me.id} />
        <ContentEditor
          key={`rev-${rev.revision}`}
          type={type}
          itemKey={key}
          initial={rev.data as Doc}
          etag={null}
          validation={null}
          mode="view"
          readOnly
        />
      </>
    );
  } else if (view === 'draft' && draft) {
    body = (
      <ContentEditor
        key={`draft-${draft.revision}`}
        type={type}
        itemKey={key}
        initial={draft.data as Doc}
        etag={draft.etag}
        validation={draft.validation ?? null}
        mode={editable ? 'edit' : 'view'}
        readOnly={!editable}
      />
    );
  } else {
    body = live ? (
      <ContentEditor
        key="live"
        type={type}
        itemKey={key}
        initial={live.data as Doc}
        etag={null}
        validation={null}
        mode="view"
        readOnly
      />
    ) : (
      <p className="empty">Not live yet.</p>
    );
  }

  return (
    <>
      <PageHead
        crumbs={[
          { href: '/content', label: 'Content' },
          { href: `/content/${type}`, label: label.many },
        ]}
        title={name}
        lede={
          <>
            <span className="mono">{key}</span> · live:{' '}
            {live ? <Status value={live.status} /> : <span className="muted">not yet</span>}
            {live
              ? ` (${live.source === 'cms' ? `CMS r${live.revision}` : 'import'}, ${relative(live.updatedAt)})`
              : null}
            {draft ? (
              <>
                {' '}
                · draft r{draft.revision}: <Status value={draft.status} />
              </>
            ) : null}
          </>
        }
      />
      <div className="grid-main-side">
        <div className="stack">
          <nav className="tabs" aria-label="Item views">
            {tabs
              .filter(([, , show]) => show)
              .map(([v, href]) => (
                <Link key={v} href={href} aria-current={view === v ? 'page' : undefined}>
                  {v === 'draft' ? `Draft r${draft?.revision}` : humanize(v)}
                </Link>
              ))}
          </nav>
          {body}
        </div>
        <aside className="stack" aria-label="Workflow">
          {draft ? (
            <section className="card stack-sm">
              <h3>
                Draft r{draft.revision} · <Status value={draft.status} />
              </h3>
              <dl className="facts">
                <dt>Author</dt>
                <dd>
                  {draft.authorId === me.id ? 'You' : <span className="mono small">{draft.authorId.slice(-8)}</span>}
                </dd>
                <dt>Editors</dt>
                <dd>{draft.editors.map((e) => (e === me.id ? 'you' : e.slice(-8))).join(', ') || '—'}</dd>
                <dt>Submitted</dt>
                <dd>{dateTime(draft.submittedAt)}</dd>
                <dt>Problems</dt>
                <dd>{draft.errorCount}</dd>
              </dl>
              {editable ? (
                <AdminForm action={submitDraft.bind(null, type, key, draft.etag)}>
                  <Submit>Submit for review</Submit>
                  {draft.errorCount ? (
                    <p className="help">
                      Fix the {draft.errorCount} problem(s) first; submitting re-checks everything.
                    </p>
                  ) : null}
                </AdminForm>
              ) : null}
              {draft.status === 'in_review' && publisher ? (
                involved ? (
                  <Notice tone="warning" title="You can’t publish this.">
                    You {draft.authorId === me.id ? 'wrote' : 'edited'} this revision. Another admin has to review and
                    publish it (four-eyes rule).
                  </Notice>
                ) : (
                  <>
                    <AdminForm
                      action={publishDraft.bind(null, type, key, draft.etag)}
                      confirm="Publish this revision? It goes live for everyone."
                      className="stack-sm"
                    >
                      <div className="field">
                        <label htmlFor="reviewNote">
                          Review note
                          {draft.safetyChanges.length ? ' (required: safety-relevant changes)' : ' (optional)'}
                        </label>
                        <textarea
                          id="reviewNote"
                          name="reviewNote"
                          rows={2}
                          required={draft.safetyChanges.length > 0}
                        />
                        {draft.safetyChanges.length ? (
                          <span className="help">{draft.safetyChanges.join('; ')}</span>
                        ) : null}
                      </div>
                      <Submit>Approve and publish</Submit>
                    </AdminForm>
                    <AdminForm action={rejectDraft.bind(null, type, key, draft.etag)} className="stack-sm">
                      <div className="field">
                        <label htmlFor="comment">What should change?</label>
                        <textarea id="comment" name="comment" rows={2} required />
                        <FieldError name="comment" />
                      </div>
                      <Submit variant="btn-secondary">Send back to author</Submit>
                    </AdminForm>
                  </>
                )
              ) : null}
              {draft.status === 'in_review' && !publisher ? (
                <p className="muted small">
                  Waiting for an admin to review it. It can’t be edited while in review; withdraw it to make changes.
                </p>
              ) : null}
              {involved || publisher ? (
                <AdminForm
                  action={withdrawDraft.bind(null, type, key)}
                  confirm="Withdraw this draft? The live version stays as it is."
                >
                  <Submit variant="btn-ghost" small>
                    Withdraw draft
                  </Submit>
                </AdminForm>
              ) : null}
            </section>
          ) : live ? (
            <section className="card stack-sm">
              <h3>Edit</h3>
              <p className="muted small">
                Changes go into a draft copied from the live version. The live item stays the same until a reviewer
                publishes the draft.
              </p>
              <AdminForm action={startDraft.bind(null, type, key)}>
                <Submit>Start a draft</Submit>
              </AdminForm>
            </section>
          ) : null}
          {draft ? (
            <section className="card stack-sm">
              <h3>Discussion</h3>
              <Timeline events={draft.events} me={me.id} />
              <AdminForm action={commentDraft.bind(null, type, key)} resetOnSuccess className="stack-sm">
                <div className="field">
                  <label htmlFor="text">Comment</label>
                  <textarea id="text" name="text" rows={2} />
                  <FieldError name="text" />
                </div>
                <Submit variant="btn-secondary" small>
                  Add comment
                </Submit>
              </AdminForm>
            </section>
          ) : null}
          {publisher && live ? (
            <section className="card stack-sm">
              <h3>{live.status === 'retired' ? 'Bring back' : 'Retire'}</h3>
              <p className="muted small">
                {live.status === 'retired'
                  ? 'Makes it available again in search, plans and on the website.'
                  : 'Hides it from search, new plans and the website. Existing logs keep it. A food used by live recipes can’t be retired.'}
              </p>
              <AdminForm
                action={(live.status === 'retired' ? restoreItem : retireItem).bind(null, type, key)}
                confirm={live.status === 'retired' ? 'Restore this item?' : 'Retire this item?'}
                className="stack-sm"
              >
                <div className="field">
                  <label htmlFor="note">Note</label>
                  <input id="note" name="note" required minLength={3} />
                  <FieldError name="note" />
                </div>
                <Submit variant={live.status === 'retired' ? 'btn-secondary' : 'btn-danger'}>
                  {live.status === 'retired' ? 'Restore' : 'Retire'}
                </Submit>
              </AdminForm>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}

function Timeline({
  events,
  me,
}: {
  events: { at: string; by: string; action: string; note: string | null }[];
  me: string;
}) {
  if (!events.length) return <p className="muted small">No activity yet.</p>;
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i} className={e.action === 'rejected' ? 'internal' : 'staff'}>
          <div className="small">
            <strong>{humanize(e.action)}</strong> by{' '}
            {e.by === me ? 'you' : <span className="mono">{e.by.slice(-8)}</span>} · {relative(e.at)}
          </div>
          {e.note ? <div className="message-body">{e.note}</div> : null}
        </li>
      ))}
    </ol>
  );
}

function RevSelect({
  id,
  label,
  value,
  history,
  hasLive,
}: {
  id: string;
  label: string;
  value: string;
  history: { revision: number; status: string }[];
  hasLive: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={id} defaultValue={value}>
        {hasLive ? <option value="live">Live</option> : null}
        {history.map((h) => (
          <option key={h.revision} value={String(h.revision)}>
            r{h.revision} ({humanize(h.status)})
          </option>
        ))}
      </select>
    </div>
  );
}
