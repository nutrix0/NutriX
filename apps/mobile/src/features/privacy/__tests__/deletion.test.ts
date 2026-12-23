import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@nutrix/api';
import {
  confirmBody,
  confirmMethod,
  daysLeft,
  deletionDate,
  deletionNotice,
  GRACE_DAYS,
  isWrongSecret,
  validateConfirm,
} from '../deletion';
import { dataExportFileName } from '../exportData';

describe('account deletion helpers', () => {
  it('confirms with the password, or an emailed code for Google-only accounts', () => {
    expect(confirmMethod({ hasPassword: true })).toBe('password');
    expect(confirmMethod({ hasPassword: false })).toBe('code');
  });

  it('counts whole days left, never negative', () => {
    const now = new Date('2026-12-23T10:00:00Z');
    expect(daysLeft('2027-01-22T10:00:00Z', now)).toBe(GRACE_DAYS);
    expect(daysLeft('2026-12-24T09:00:00Z', now)).toBe(1);
    expect(daysLeft('2026-12-20T00:00:00Z', now)).toBe(0);
  });

  it('formats the deletion date in the app language', () => {
    expect(deletionDate('2027-01-22T10:00:00Z', 'en')).toMatch(/22 January 2027/);
    expect(deletionDate('2027-01-22T10:00:00Z', 'hi')).toMatch(/2027/);
  });

  it('validates before sending', () => {
    expect(validateConfirm('password', '')).toBe('required');
    expect(validateConfirm('password', 'x')).toBeNull();
    expect(validateConfirm('code', '12345')).toBe('codeFormat');
    expect(validateConfirm('code', '12a456')).toBe('codeFormat');
    expect(validateConfirm('code', ' 123456 ')).toBeNull();
  });

  it('sends passwords exactly as typed and codes trimmed', () => {
    expect(confirmBody('password', ' pass word ')).toEqual({ password: ' pass word ' });
    expect(confirmBody('code', ' 123456 ')).toEqual({ code: '123456' });
  });

  it('puts a wrong password or code under the field, other errors in a banner', () => {
    const problem = (code: string) =>
      new ApiError(400, { type: 'about:blank', title: 'x', status: 400, code } as never, 'x');
    expect(isWrongSecret(problem('INVALID_CREDENTIALS'))).toBe(true);
    expect(isWrongSecret(problem('INVALID_CODE'))).toBe(true);
    expect(isWrongSecret(problem('RATE_LIMITED'))).toBe(false);
    expect(isWrongSecret(new Error('x'))).toBe(false);
  });

  it('keeps the post-sign-out confirmation until cleared', async () => {
    await AsyncStorage.clear();
    expect(await deletionNotice.read()).toBeNull();
    await deletionNotice.save('2027-01-22T10:00:00.000Z');
    expect(await deletionNotice.read()).toBe('2027-01-22T10:00:00.000Z');
    await deletionNotice.clear();
    expect(await deletionNotice.read()).toBeNull();
  });

  it('names the export file by date', () => {
    expect(dataExportFileName('2026-12-23')).toBe('nutrix-my-data-2026-12-23.json');
  });
});
