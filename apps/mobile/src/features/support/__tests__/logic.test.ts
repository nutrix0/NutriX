import enSupport from '@/i18n/locales/en/support.json';
import hiSupport from '@/i18n/locales/hi/support.json';
import enProgress from '@/i18n/locales/en/progress.json';
import hiProgress from '@/i18n/locales/hi/progress.json';
import { routeForLink } from '@/features/progress/format';
import { feedbackScreen } from '../api';
import { canReply, statusTone } from '../format';
import { ticketIdFromLink } from '../links';
import { ratingStore, shouldAskForRating } from '../rating';
import { validateReply, validateTicket } from '../validation';

const DAY = 24 * 60 * 60_000;
const now = new Date('2027-01-10T10:00:00.000Z');
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();

describe('when to ask for a rating', () => {
  it('never without a recent good moment', () => {
    expect(shouldAskForRating(null, now)).toBe(false);
    expect(shouldAskForRating({}, now)).toBe(false);
    expect(shouldAskForRating({ goodMomentAt: ago(4) }, now)).toBe(false);
  });

  it('asks after a fresh good moment, once in 60 days', () => {
    expect(shouldAskForRating({ goodMomentAt: ago(1) }, now)).toBe(true);
    expect(shouldAskForRating({ goodMomentAt: ago(0.1), promptedAt: ago(30) }, now)).toBe(false);
    expect(shouldAskForRating({ goodMomentAt: ago(0.1), promptedAt: ago(61) }, now)).toBe(true);
  });

  it('stays on screen the day it was first shown, until answered', () => {
    expect(shouldAskForRating({ goodMomentAt: ago(0.5), promptedAt: ago(0.2) }, now)).toBe(true);
    expect(shouldAskForRating({ goodMomentAt: ago(0.5), promptedAt: ago(0.2), dismissedAt: ago(0.1) }, now)).toBe(
      false,
    );
  });

  it('respects a dismissal or a rating for 60 days', () => {
    expect(shouldAskForRating({ goodMomentAt: ago(0.1), dismissedAt: ago(59) }, now)).toBe(false);
    expect(shouldAskForRating({ goodMomentAt: ago(0.1), ratedAt: ago(10) }, now)).toBe(false);
    expect(shouldAskForRating({ goodMomentAt: ago(0.1), dismissedAt: ago(61), ratedAt: ago(90) }, now)).toBe(true);
  });

  it('remembers per account on the device', async () => {
    await ratingStore.goodMoment('u1', 'workout_completed', now);
    await ratingStore.prompted('u1', now);
    await ratingStore.prompted('u1', new Date(now.getTime() + 60_000)); // same day: first ask kept
    const s = await ratingStore.read('u1');
    expect(s).toMatchObject({
      goodMoment: 'workout_completed',
      goodMomentAt: now.toISOString(),
      promptedAt: now.toISOString(),
    });
    expect(await ratingStore.read('u2')).toBeNull();
    await ratingStore.dismissed('u1', now);
    expect(shouldAskForRating(await ratingStore.read('u1'), now)).toBe(false);
  });
});

describe('ticket form checks', () => {
  it('matches the API limits', () => {
    expect(validateTicket({ subject: 'ab', category: undefined, message: '' })).toEqual({
      subject: 'subjectShort',
      category: 'categoryRequired',
      message: 'messageRequired',
    });
    expect(validateTicket({ subject: 'Meal won’t save', category: 'nutrition', message: 'Poha at breakfast' })).toEqual(
      {},
    );
    expect(validateTicket({ subject: 'x'.repeat(201), category: 'bug', message: 'y'.repeat(5001) })).toEqual({
      subject: 'subjectLong',
      message: 'messageLong',
    });
    expect(validateReply(' ')).toBe('messageRequired');
    expect(validateReply('ok')).toBeNull();
  });

  it('shows statuses sensibly', () => {
    expect(statusTone('pending_user')).toBe('accent');
    expect(statusTone('closed')).toBe('neutral');
    expect(canReply('closed')).toBe(false);
    expect(canReply('resolved')).toBe(true);
  });

  it('sends only screen names the API accepts', () => {
    expect(feedbackScreen('today_nudge')).toBe('today_nudge');
    expect(feedbackScreen('help screen!')).toBe('help_screen_');
    expect(feedbackScreen('')).toBeUndefined();
    expect(feedbackScreen('x'.repeat(80))).toHaveLength(60);
  });
});

describe('inbox links to tickets', () => {
  it('opens the ticket for support replies', () => {
    expect(ticketIdFromLink('/support/tickets/66a1b2c3d4e5f60718293a4b')).toBe('66a1b2c3d4e5f60718293a4b');
    expect(routeForLink('/support/tickets/66a1b2c3d4e5f60718293a4b')).toBe('/help/66a1b2c3d4e5f60718293a4b');
    expect(routeForLink('nutrix://support/tickets/abc')).toBe('/help/abc');
    expect(routeForLink('/support/tickets/../x')).toBeNull();
    expect(routeForLink('nutrix://workouts/today')).toBe('/workouts');
  });
});

function keysOf(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k));
}

describe('support translations', () => {
  it('Hindi has exactly the English keys', () => {
    expect(keysOf(hiSupport).sort()).toEqual(keysOf(enSupport).sort());
    expect(Object.keys(hiProgress.prefs.categories).sort()).toEqual(Object.keys(enProgress.prefs.categories).sort());
  });
});
