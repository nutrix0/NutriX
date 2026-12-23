import { expect, type Page } from '@playwright/test';
import { PASSWORD } from './ids';
import { createStaff, type StaffRole } from './staff';
import { urls } from './stack';
import { Authenticator } from './totp';

export interface StaffMember {
  email: string;
  role: StaffRole;
  password: string;
  authenticator: Authenticator;
  recoveryCodes: string[];
}

/**
 * A new staff member's first sign-in, through the UI: temporary password → own password →
 * authenticator enrolment (the test reads the key instead of scanning the QR) → recovery codes.
 */
export async function firstSignIn(page: Page, who: string, role: StaffRole): Promise<StaffMember> {
  const staff = createStaff(who, role);
  await page.goto(`${urls().admin}/login`);
  await page.getByLabel('Work email').fill(staff.email);
  await page.getByLabel('Password').fill(staff.temporaryPassword);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Choose your own password' })).toBeVisible();
  // The previous form's values must not carry over (regression: they used to).
  await expect(page.getByLabel('New password')).toHaveValue('');
  await page.getByLabel('New password').fill(PASSWORD);
  await page.getByLabel('Repeat it').fill(PASSWORD);
  await page.getByRole('button', { name: 'Save and continue' }).click();

  await expect(page.getByRole('heading', { name: 'Scan this with your authenticator app' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
  await page.getByText('Can’t scan? Enter this key instead').click();
  const secret = (await page.locator('details p.mono').innerText()).trim();
  const authenticator = Authenticator.fromBase32(secret);
  await page.getByLabel('6-digit code').fill(await authenticator.code());
  await page.getByRole('button', { name: /confirm|verify|sign in/i }).click();

  await expect(page.getByRole('heading', { name: 'Your recovery codes' })).toBeVisible();
  const recoveryCodes = (await page.getByLabel('Recovery codes').locator('span').allInnerTexts()).map((c) => c.trim());
  expect(recoveryCodes).toHaveLength(10);
  const proceed = page.getByRole('button', { name: 'Continue to the dashboard' });
  await expect(proceed).toBeDisabled();
  await page.getByLabel('I’ve saved these codes somewhere safe').check();
  await proceed.click();
  await expect(page).not.toHaveURL(/\/login/);
  return { email: staff.email, role, password: PASSWORD, authenticator, recoveryCodes };
}

/** A later sign-in: password, then a fresh authenticator code. */
export async function signIn(page: Page, staff: StaffMember) {
  await page.goto(`${urls().admin}/login`);
  await page.getByLabel('Work email').fill(staff.email);
  await page.getByLabel('Password').fill(staff.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Enter your code' })).toBeVisible();
  await page.getByLabel('6-digit code').fill(await staff.authenticator.code());
  await page.getByRole('button', { name: /confirm|verify|sign in|continue/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Answers the step-up dialog if it appears (sensitive actions need a fresh code). */
export async function stepUp(page: Page, staff: StaffMember) {
  const dialog = page.getByRole('dialog', { name: 'Confirm it’s you' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('6-digit code').fill(await staff.authenticator.code());
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden();
}
