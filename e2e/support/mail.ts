import { expect } from '@playwright/test';
import { urls } from './stack';

interface Summary {
  ID: string;
  Subject: string;
  To: { Address: string }[];
  Created: string;
}

/** Waits for the newest email to `to` whose subject matches, and returns its plain text. */
export async function waitForEmail(to: string, subject: RegExp, timeoutMs = 30_000): Promise<string> {
  let found: Summary | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${urls().mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
        const body = (await res.json()) as { messages: Summary[] };
        found = body.messages.find((m) => subject.test(m.Subject));
        return Boolean(found);
      },
      { timeout: timeoutMs, message: `email to ${to} matching ${subject}` },
    )
    .toBe(true);
  const res = await fetch(`${urls().mailpit}/api/v1/message/${found!.ID}`);
  const msg = (await res.json()) as { Text: string; HTML: string };
  return msg.Text || msg.HTML;
}

/** The first link in an email that starts with `prefix`. */
export function linkIn(text: string, prefix: string): string {
  const match = text.match(new RegExp(`${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\s"'<>)\\]]+`));
  if (!match) throw new Error(`no link starting with ${prefix} in:\n${text}`);
  return match[0].replace(/&amp;/g, '&');
}

/** A 6-digit code from an email. */
export function codeIn(text: string): string {
  const match = text.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`no 6-digit code in:\n${text}`);
  return match[1]!;
}
