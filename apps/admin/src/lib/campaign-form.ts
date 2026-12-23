import { str } from './action-result';

export type Segment = {
  tiers: ('free' | 'premium')[];
  locales: ('en' | 'hi')[];
  inactiveDays: number | null;
  onboardingIncomplete: boolean;
};

/** The segment part of a campaign form. */
export function segmentOf(form: FormData): Segment {
  const tiers = form.getAll('tiers').filter((t): t is 'free' | 'premium' => t === 'free' || t === 'premium');
  const locales = form.getAll('locales').filter((t): t is 'en' | 'hi' => t === 'en' || t === 'hi');
  const raw = str(form, 'inactiveDays');
  const days = Number(raw);
  return {
    tiers,
    locales,
    inactiveDays: raw && Number.isInteger(days) && days >= 1 && days <= 365 ? days : null,
    onboardingIncomplete: form.get('onboardingIncomplete') === 'on',
  };
}

/** A whole campaign form as the API body (en required; an empty hi is left out). */
export function campaignBody(form: FormData) {
  const hiTitle = str(form, 'titleHi');
  const hiBody = str(form, 'bodyHi');
  const link = str(form, 'link');
  return {
    name: str(form, 'name'),
    title: { en: str(form, 'titleEn'), ...(hiTitle ? { hi: hiTitle } : {}) },
    body: { en: str(form, 'bodyEn'), ...(hiBody ? { hi: hiBody } : {}) },
    link: link || null,
    promotional: form.get('promotional') === 'on',
    push: form.get('push') === 'on',
    segment: segmentOf(form),
  };
}

export type CampaignBody = ReturnType<typeof campaignBody>;

/** Field errors the API would also give, caught before sending. */
export function campaignErrors(b: CampaignBody): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!b.name) fields.name = 'Required';
  if (!b.title.en) fields.titleEn = 'Required';
  if (!b.body.en) fields.bodyEn = 'Required';
  if (b.link && !/^\/[A-Za-z0-9/_\-?=&.]*$/.test(b.link)) fields.link = 'An in-app path starting with /, e.g. /premium';
  return fields;
}
