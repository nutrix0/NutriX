import { expect } from '@playwright/test';
import { fakeIp, PASSWORD, uniqueEmail } from './ids';
import { urls } from './stack';

/** A person driven partly through the API (setup), partly through the UI (what is tested). */
export interface Person {
  email: string;
  password: string;
  ip: string;
  accessToken: string;
  userId: string;
}

const ADULT_DOB = '1994-03-14';

async function call<T>(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; ip?: string; expect?: number } = {},
): Promise<T> {
  const res = await fetch(`${urls().api}/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': opts.ip ?? fakeIp(),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  if (opts.expect !== undefined) {
    expect(res.status, `${method} ${path}: ${text.slice(0, 400)}`).toBe(opts.expect);
  } else if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 400)}`);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, token?: string) => call<T>('GET', path, { token }),
  post: <T>(path: string, body: unknown, token?: string) => call<T>('POST', path, { token, body }),
  put: <T>(path: string, body: unknown, token?: string) => call<T>('PUT', path, { token, body }),
  patch: <T>(path: string, body: unknown, token?: string) => call<T>('PATCH', path, { token, body }),
  raw: call,
};

export async function legalVersions() {
  const [terms, privacy] = await Promise.all([
    api.get<{ version: string }>('/legal/terms'),
    api.get<{ version: string }>('/legal/privacy-notice'),
  ]);
  return { termsVersion: terms.version, privacyNoticeVersion: privacy.version };
}

/** Registers through the API (for tests whose subject is something after sign-up). */
export async function registerViaApi(who: string): Promise<Person> {
  const email = uniqueEmail(who);
  const ip = fakeIp();
  const res = await call<{ accessToken: string; user: { id: string } }>('POST', '/auth/register', {
    ip,
    body: {
      email,
      password: PASSWORD,
      dob: ADULT_DOB,
      consents: await legalVersions(),
      timezone: 'Asia/Kolkata',
    },
    expect: 201,
  });
  return { email, password: PASSWORD, ip, accessToken: res.accessToken, userId: res.user.id };
}

export async function loginViaApi(person: Pick<Person, 'email' | 'password' | 'ip'>) {
  const res = await call<{ accessToken: string; user: { id: string } }>('POST', '/auth/login', {
    ip: person.ip,
    body: { email: person.email, password: person.password },
    expect: 200,
  });
  return res.accessToken;
}

/** The onboarding answers a typical person gives (the web hands onboarding to the app). */
export const ONBOARDING = {
  basics: { displayName: 'Meera', sexForCalc: 'female' },
  body: { heightCm: 160, currentWeightKg: 66 },
  goal: { goal: 'weight_loss', targetWeightKg: 60 },
  activity: { activityLevel: 'light', experience: 'beginner' },
  workout: { location: 'home', daysPerWeek: 3, sessionMinutes: 30, equipment: ['yoga_mat'] },
  diet: { type: 'vegetarian', mealsPerDay: 4, budget: 'medium', cuisines: ['north_indian'] },
} as const;

export async function onboardViaApi(token: string) {
  for (const [step, data] of Object.entries(ONBOARDING)) {
    await api.patch(`/onboarding/steps/${step}`, data, token);
  }
  await api.post('/onboarding/complete', {}, token);
}

/** A signed-up, onboarded person with plans, ready to use the dashboard. */
export async function readyPerson(who: string): Promise<Person> {
  const p = await registerViaApi(who);
  await onboardViaApi(p.accessToken);
  return p;
}
