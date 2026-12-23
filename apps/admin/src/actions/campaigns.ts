'use server';

import { adminAction } from '@/lib/action';
import { str, type ActionResult } from '@/lib/action-result';
import { campaignBody, campaignErrors, segmentOf, type CampaignBody } from '@/lib/campaign-form';

function invalid(b: CampaignBody): ActionResult | null {
  const fields = campaignErrors(b);
  return Object.keys(fields).length ? { status: 'error', message: 'Fill in the highlighted fields.', fields } : null;
}

export async function dryRun(form: FormData): Promise<ActionResult> {
  const segment = segmentOf(form);
  return adminAction(async (api) => {
    const res = await api.POST('/v1/admin/campaigns/dry-run', {
      body: { segment, promotional: form.get('promotional') === 'on', push: form.get('push') === 'on' },
    });
    return {
      data: res.data,
      message: `${res.data?.targeted ?? 0} people would get it in their inbox; ${res.data?.pushEligible ?? 0} would also get a push.`,
    };
  });
}

export async function createCampaign(form: FormData): Promise<ActionResult> {
  const body = campaignBody(form);
  const bad = invalid(body);
  if (bad) return bad;
  return adminAction(
    async (api) => {
      const res = await api.POST('/v1/admin/campaigns', { body });
      return { redirect: `/campaigns/${res.data!.id}` };
    },
    { revalidate: ['/campaigns'], message: 'Draft saved.' },
  );
}

export async function updateCampaign(id: string, form: FormData): Promise<ActionResult> {
  const body = campaignBody(form);
  const bad = invalid(body);
  if (bad) return bad;
  return adminAction(
    (api) => api.PATCH('/v1/admin/campaigns/{id}', { params: { path: { id } }, body }).then(() => {}),
    {
      revalidate: [`/campaigns/${id}`, '/campaigns'],
      message: 'Saved.',
    },
  );
}

export async function scheduleCampaign(id: string, form: FormData): Promise<ActionResult> {
  const when = str(form, 'scheduledFor');
  let scheduledFor: string | null = null;
  if (when) {
    const t = Date.parse(`${when}:00+05:30`);
    if (!Number.isFinite(t) || t < Date.now())
      return {
        status: 'error',
        message: 'Pick a time in the future (India time), or leave it empty to send now.',
        fields: { scheduledFor: 'In the future' },
      };
    scheduledFor = new Date(t).toISOString();
  }
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/campaigns/{id}/schedule', { params: { path: { id } }, body: { scheduledFor } })
        .then(() => {}),
    {
      revalidate: [`/campaigns/${id}`, '/campaigns'],
      message: scheduledFor ? 'Scheduled.' : 'Sending now, in batches of 200.',
    },
  );
}

export async function cancelCampaign(id: string): Promise<ActionResult> {
  return adminAction(
    (api) => api.POST('/v1/admin/campaigns/{id}/cancel', { params: { path: { id } } }).then(() => {}),
    {
      revalidate: [`/campaigns/${id}`, '/campaigns'],
      message: 'Cancelled.',
    },
  );
}
