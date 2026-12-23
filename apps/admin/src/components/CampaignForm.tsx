'use client';

import { createCampaign, dryRun, updateCampaign } from '@/actions/campaigns';
import { AdminForm, FieldError, Submit } from './AdminForm';
import { useState } from 'react';

type Campaign = {
  id: string;
  name: string;
  title: { en: string; hi: string | null };
  body: { en: string; hi: string | null };
  link: string | null;
  promotional: boolean;
  push: boolean;
  segment: { tiers?: string[]; locales?: string[]; inactiveDays?: number | null; onboardingIncomplete?: boolean };
};

/** Create or edit a campaign draft: name, en/hi templates, link, channels, segment, and a dry-run count. */
export function CampaignForm({ campaign, readOnly }: { campaign?: Campaign; readOnly?: boolean }) {
  const action = campaign ? updateCampaign.bind(null, campaign.id) : createCampaign;
  const seg = campaign?.segment ?? {};
  return (
    <AdminForm action={action} className="stack">
      <section className="card">
        <h2>Message</h2>
        <div className="form-grid">
          <div className="field wide">
            <label htmlFor="name">Internal name</label>
            <input id="name" name="name" defaultValue={campaign?.name} readOnly={readOnly} maxLength={120} required />
            <span className="help">Only staff see this.</span>
            <FieldError name="name" />
          </div>
          <div className="field">
            <label htmlFor="titleEn">
              Title <span className="lang">en</span>
            </label>
            <input
              id="titleEn"
              name="titleEn"
              lang="en"
              defaultValue={campaign?.title.en}
              readOnly={readOnly}
              maxLength={400}
              required
            />
            <FieldError name="titleEn" />
          </div>
          <div className="field">
            <label htmlFor="titleHi">
              Title <span className="lang">hi</span>
            </label>
            <input
              id="titleHi"
              name="titleHi"
              lang="hi"
              defaultValue={campaign?.title.hi ?? ''}
              readOnly={readOnly}
              maxLength={400}
            />
            <span className="help">Hindi users get English when empty.</span>
          </div>
          <div className="field">
            <label htmlFor="bodyEn">
              Text <span className="lang">en</span>
            </label>
            <textarea
              id="bodyEn"
              name="bodyEn"
              lang="en"
              rows={3}
              defaultValue={campaign?.body.en}
              readOnly={readOnly}
              maxLength={400}
              required
            />
            <FieldError name="bodyEn" />
          </div>
          <div className="field">
            <label htmlFor="bodyHi">
              Text <span className="lang">hi</span>
            </label>
            <textarea
              id="bodyHi"
              name="bodyHi"
              lang="hi"
              rows={3}
              defaultValue={campaign?.body.hi ?? ''}
              readOnly={readOnly}
              maxLength={400}
            />
          </div>
          <div className="field">
            <label htmlFor="link">Opens (optional)</label>
            <input
              id="link"
              name="link"
              className="mono"
              placeholder="/premium"
              defaultValue={campaign?.link ?? ''}
              readOnly={readOnly}
            />
            <span className="help">An in-app path, e.g. /premium or /progress.</span>
            <FieldError name="link" />
          </div>
        </div>
      </section>
      <section className="card">
        <h2>Channels</h2>
        <div className="checks">
          <label className="check">
            <input type="checkbox" name="push" defaultChecked={campaign?.push} disabled={readOnly} /> Also send a push
            notification
          </label>
          <label className="check">
            <input type="checkbox" name="promotional" defaultChecked={campaign?.promotional} disabled={readOnly} />{' '}
            Promotional (offers)
          </label>
        </div>
        <p className="help" style={{ marginTop: 6 }}>
          Everyone in the segment gets an inbox item. Promotional pushes go only to people who turned on offers and gave
          marketing consent; announcements push to people who allow announcements. Quiet hours are respected.
        </p>
      </section>
      <section className="card">
        <h2>Who gets it</h2>
        <div className="form-grid">
          <fieldset className="fieldset">
            <legend>Plan</legend>
            <div className="checks">
              {['free', 'premium'].map((t) => (
                <label className="check" key={t}>
                  <input
                    type="checkbox"
                    name="tiers"
                    value={t}
                    defaultChecked={seg.tiers?.includes(t)}
                    disabled={readOnly}
                  />{' '}
                  {t === 'free' ? 'Free' : 'Premium'}
                </label>
              ))}
            </div>
            <span className="help">None ticked = both.</span>
          </fieldset>
          <fieldset className="fieldset">
            <legend>Language</legend>
            <div className="checks">
              {['en', 'hi'].map((t) => (
                <label className="check" key={t}>
                  <input
                    type="checkbox"
                    name="locales"
                    value={t}
                    defaultChecked={seg.locales?.includes(t)}
                    disabled={readOnly}
                  />{' '}
                  {t === 'en' ? 'English' : 'Hindi'}
                </label>
              ))}
            </div>
            <span className="help">None ticked = both.</span>
          </fieldset>
          <div className="field">
            <label htmlFor="inactiveDays">Inactive for at least (days)</label>
            <input
              id="inactiveDays"
              name="inactiveDays"
              type="number"
              min={1}
              max={365}
              defaultValue={seg.inactiveDays ?? ''}
              readOnly={readOnly}
            />
          </div>
          <label className="check">
            <input
              type="checkbox"
              name="onboardingIncomplete"
              defaultChecked={seg.onboardingIncomplete}
              disabled={readOnly}
            />{' '}
            Only people who haven’t finished onboarding
          </label>
        </div>
        <p className="help" style={{ marginTop: 6 }}>
          Only active, non-staff accounts are included.
        </p>
        <DryRun />
      </section>
      {readOnly ? null : (
        <div className="sticky-bar">
          <span style={{ flex: 1 }} />
          <Submit>{campaign ? 'Save draft' : 'Create draft'}</Submit>
        </div>
      )}
    </AdminForm>
  );
}

/** Counts the segment right now, from the same form fields, without saving. */
function DryRun() {
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="actions" style={{ marginTop: 10 }}>
      <button
        type="button"
        className="btn-secondary btn-sm"
        disabled={busy}
        onClick={async (e) => {
          const form = (e.currentTarget as HTMLButtonElement).form;
          if (!form) return;
          setBusy(true);
          const r = await dryRun(new FormData(form));
          setBusy(false);
          setResult(r.status === 'success' ? (r.message ?? '') : (r.message ?? 'Couldn’t count.'));
        }}
      >
        {busy ? 'Counting…' : 'Count who’d get it'}
      </button>
      {result ? (
        <span role="status" className="small">
          {result}
        </span>
      ) : null}
    </div>
  );
}
