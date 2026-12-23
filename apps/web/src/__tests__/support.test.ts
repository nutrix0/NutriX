import { ApiError } from '@nutrix/api';
import en from '@/i18n/en';
import { authErrorMessage } from '@/lib/api-errors';
import { ticketIdFromLink, webPathFor } from '@/lib/deep-links';
import { canReply, isCategory, parseRating, validateReply, validateTicket } from '@/lib/support';

describe('support forms', () => {
  it('checks a new ticket like the API does', () => {
    expect(validateTicket({ subject: 'Hi', category: 'bug', message: 'x' })).toEqual({ subject: 'subjectShort' });
    expect(validateTicket({ subject: 'Can’t log a meal', category: 'nope', message: '  ' })).toEqual({
      category: 'categoryRequired',
      message: 'messageRequired',
    });
    expect(
      validateTicket({ subject: 'Can’t log a meal', category: 'nutrition', message: 'Dal search is empty' }),
    ).toEqual({});
    expect(validateTicket({ subject: 'x'.repeat(201), category: 'other', message: 'y'.repeat(5001) })).toEqual({
      subject: 'subjectLong',
      message: 'messageLong',
    });
  });

  it('checks replies and ratings', () => {
    expect(validateReply('  ')).toBe('messageRequired');
    expect(validateReply('Thanks!')).toBeNull();
    expect(parseRating('4')).toBe(4);
    expect(parseRating('0')).toBeNull();
    expect(parseRating('2.5')).toBeNull();
    expect(parseRating('')).toBeNull();
    expect(isCategory('billing')).toBe(true);
    expect(canReply('closed')).toBe(false);
    expect(canReply('resolved')).toBe(true);
  });
});

describe('support links', () => {
  it('opens tickets from inbox links', () => {
    expect(ticketIdFromLink('/support/tickets/66a1b2c3d4e5f60718293a4b')).toBe('66a1b2c3d4e5f60718293a4b');
    expect(webPathFor('/support/tickets/66a1b2c3d4e5f60718293a4b')).toBe('/app/help/66a1b2c3d4e5f60718293a4b');
    expect(webPathFor('nutrix://support/tickets/abc123')).toBe('/app/help/abc123');
    expect(ticketIdFromLink('/support/tickets/../../admin')).toBeNull();
    expect(webPathFor('nutrix://progress')).toBe('/app/progress');
  });
});

describe('suspended accounts', () => {
  it('get a clear sign-in message', () => {
    const err = new ApiError(403, { type: 'about:blank', title: 'Forbidden', status: 403, code: 'FORBIDDEN' } as never);
    expect(authErrorMessage(err, en)).toBe(en.auth.errors.suspended);
  });
});
