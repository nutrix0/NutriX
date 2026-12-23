import { randomBytes } from 'node:crypto';

/** A unique, obviously fake address per test run (the stack's mail goes to Mailpit only). */
export const uniqueEmail = (who: string) =>
  `${who}.${Date.now().toString(36)}${randomBytes(3).toString('hex')}@e2e.nutrix.test`;

/** A distinct documentation-range IP per simulated person, sent as X-Forwarded-For. */
export const fakeIp = () => `198.51.100.${1 + (randomBytes(1)[0]! % 250)}`;

export const PASSWORD = 'correct horse battery staple';
