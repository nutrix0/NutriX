import {
  ageOn,
  parseDob,
  validateDob,
  validateEmail,
  validateNewPassword,
  validateRegister,
  validateCode,
} from '../validation';

const today = new Date(2026, 11, 24); // 24 Dec 2026, local time

describe('parseDob', () => {
  it('builds an ISO date from day/month/year', () => {
    expect(parseDob({ day: '5', month: '8', year: '1995' })).toBe('1995-08-05');
    expect(parseDob({ day: '29', month: '02', year: '2000' })).toBe('2000-02-29');
  });
  it('rejects impossible or malformed dates', () => {
    expect(parseDob({ day: '29', month: '2', year: '2001' })).toBeNull();
    expect(parseDob({ day: '31', month: '4', year: '1990' })).toBeNull();
    expect(parseDob({ day: '0', month: '1', year: '1990' })).toBeNull();
    expect(parseDob({ day: '1', month: '13', year: '1990' })).toBeNull();
    expect(parseDob({ day: '1', month: '1', year: '90' })).toBeNull();
    expect(parseDob({ day: 'a', month: '1', year: '1990' })).toBeNull();
  });
});

describe('age and DOB validation', () => {
  it('counts whole years, with the birthday itself counting', () => {
    expect(ageOn('2008-12-24', today)).toBe(18);
    expect(ageOn('2008-12-25', today)).toBe(17);
  });
  it('reports the right error', () => {
    expect(validateDob({ day: '', month: '', year: '' }, today)).toBe('dobRequired');
    expect(validateDob({ day: '31', month: '2', year: '1990' }, today)).toBe('dobInvalid');
    expect(validateDob({ day: '1', month: '1', year: '2030' }, today)).toBe('dobFuture');
    expect(validateDob({ day: '25', month: '12', year: '2008' }, today)).toBe('underage');
    expect(validateDob({ day: '24', month: '12', year: '2008' }, today)).toBeNull();
    expect(validateDob({ day: '1', month: '1', year: '1900' }, today)).toBe('dobInvalid');
  });
});

describe('email, password and code', () => {
  it('validates email', () => {
    expect(validateEmail('')).toBe('emailRequired');
    expect(validateEmail('asha@')).toBe('emailInvalid');
    expect(validateEmail('  Asha@Example.com ')).toBeNull();
  });
  it('mirrors the server password rules', () => {
    expect(validateNewPassword('')).toBe('passwordRequired');
    expect(validateNewPassword('short')).toBe('passwordTooShort');
    expect(validateNewPassword('aaaaaaaabbbb')).toBe('passwordRepetitive');
    expect(validateNewPassword('x'.repeat(129))).toBe('passwordTooLong');
    expect(validateNewPassword('asha@example.com', 'Asha@example.com')).toBe('passwordSameAsEmail');
    expect(validateNewPassword('masala chai at dawn', 'asha@example.com')).toBeNull();
  });
  it('accepts only 6-digit codes', () => {
    expect(validateCode('123456')).toBeNull();
    expect(validateCode(' 123456 ')).toBeNull();
    expect(validateCode('12345')).toBe('codeInvalid');
    expect(validateCode('12a456')).toBe('codeInvalid');
  });
});

describe('validateRegister', () => {
  const valid = {
    email: 'asha@example.com',
    password: 'masala chai at dawn',
    dob: { day: '15', month: '8', year: '1995' },
    acceptedTerms: true,
  };
  it('passes a complete form', () => {
    expect(validateRegister(valid, today)).toEqual({});
  });
  it('collects every problem at once', () => {
    expect(
      validateRegister(
        { email: 'x', password: 'abc', dob: { day: '1', month: '1', year: '2015' }, acceptedTerms: false },
        today,
      ),
    ).toEqual({ email: 'emailInvalid', password: 'passwordTooShort', dob: 'underage', consents: 'consentRequired' });
  });
});
