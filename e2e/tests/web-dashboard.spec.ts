import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { api, loginViaApi, onboardViaApi } from '../support/api';
import { fakeIp, PASSWORD, uniqueEmail } from '../support/ids';
import { urls } from '../support/stack';

async function signIn(page: Page, email: string) {
  await page.goto(`${urls().web}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/app/);
}

test.describe.configure({ mode: 'serial' });

test.describe('signed-in website', () => {
  const email = uniqueEmail('web');
  const person = { email, password: PASSWORD, ip: fakeIp() };

  test('register with the age gate and consents, then finish setup', async ({ page }) => {
    await page.goto(`${urls().web}/register`);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByLabel('Day').fill('14');
    await page.getByLabel('Month').fill('3');
    await page.getByLabel('Year').fill('1994');
    const create = page.getByRole('button', { name: 'Create account' });
    // Consent is required: without it the form refuses.
    await create.click();
    await expect(page.getByText('Please accept the Terms and Privacy Notice to continue.')).toBeVisible();
    // The password is never sent back to the page, so it has to be typed again.
    await expect(page.getByLabel('Password')).toHaveValue('');
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('checkbox', { name: /I am 18 or older/ }).check();
    await create.click();
    await page.waitForURL(/\/app/);

    // The website hands onboarding to the app; it says so instead of showing empty plans.
    await expect(page.getByText(/finish (setting up|setup)|set up .* in the app/i).first()).toBeVisible();

    // Onboarding through the API stands in for the app here (the app's own flow is in app.spec).
    await onboardViaApi(await loginViaApi(person));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Meera');
    await expect(page.getByRole('region', { name: 'Water' })).toBeVisible();
  });

  test('Today: water, then the meal plan regenerates', async ({ page }) => {
    await signIn(page, email);
    const water = page.getByRole('region', { name: 'Water' });
    await water.getByRole('button', { name: '+ Add 250 ml' }).click();
    await expect(water.getByText('250 ml', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Meals', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Meal plan' })).toBeVisible();
    const before = await page.getByRole('main').innerText();
    // It replaces swaps, so the browser asks first.
    page.once('dialog', (d) => {
      expect(d.type()).toBe('confirm');
      void d.accept();
    });
    await page.getByRole('button', { name: 'Make a new plan' }).click();
    await expect(page.getByText('Your new plan is ready.')).toBeVisible();
    await expect.poll(async () => (await page.getByRole('main').innerText()) !== before).toBe(true);
  });

  test('Progress: log weight, sleep and steps; they show up', async ({ page }) => {
    await signIn(page, email);
    await page.goto(`${urls().web}/app/progress`);
    const weight = page.getByRole('form', { name: 'Log weight' });
    await weight.getByLabel('Weight (kg)').fill('65.4');
    await weight.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Recent entries' })).toContainText('65.4 kg');

    const sleep = page.getByRole('form', { name: 'Log sleep' });
    await sleep.getByLabel('Hours asleep').fill('7.5');
    await sleep.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Sleep' })).toContainText(/7\.5|7 h 30/);

    const steps = page.getByRole('form', { name: 'Log steps' });
    await steps.getByLabel('Steps').fill('8200');
    await steps.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Steps' })).toContainText(/8,200|8200/);

    // Today shows the same numbers.
    await page.goto(`${urls().web}/app`);
    await expect(page.getByRole('region', { name: /Steps/ })).toContainText(/8,200|8200/);
  });

  test('Reports: the CSV export has the logged data', async ({ page }) => {
    await signIn(page, email);
    await page.goto(`${urls().web}/app/reports`);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download : Progress data (CSV)' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const csv = readFileSync((await download.path())!, 'utf8');
    expect(csv).toContain('65.4');
    expect(csv).toContain('8200');

    const [pdf] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download : This week’s report (PDF)' }).click(),
    ]);
    expect(
      readFileSync((await pdf.path())!)
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
  });

  test('Privacy: download my data', async ({ page }) => {
    await signIn(page, email);
    await page.goto(`${urls().web}/app/privacy`);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download my data' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^nutrix-export-\d{4}-\d{2}-\d{2}\.json$/);
    const data = JSON.parse(readFileSync((await download.path())!, 'utf8')) as Record<string, unknown>;
    expect(JSON.stringify(data)).toContain(email);
    expect(JSON.stringify(data)).toContain('65.4');
    expect(JSON.stringify(data)).not.toMatch(/passwordHash|argon2/);
  });

  test('Help: contact support', async ({ page }) => {
    await signIn(page, email);
    await page.goto(`${urls().web}/app/help`);
    const form = page.getByRole('form', { name: 'Contact support' });
    await form.getByLabel('Subject').fill('Weekly report question');
    await form.getByLabel('What is it about?').selectOption({ index: 1 });
    await form.getByRole('textbox', { name: /Message/ }).fill('When does my first weekly report arrive?');
    await form.getByRole('button', { name: 'Send' }).click();
    // It opens the new request's thread, then lists it under "Your requests".
    await expect(page.getByRole('heading', { level: 1, name: 'Weekly report question' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText(/Sent\. Request #\d+ is open/);
    await page.getByRole('link', { name: 'All requests' }).click();
    await expect(page.getByRole('region', { name: 'Your requests' })).toContainText('Weekly report question');
  });

  test('Hindi: the dashboard switches language', async ({ page }) => {
    await signIn(page, email);
    await page.getByRole('link', { name: 'Language: हिन्दी' }).click();
    await expect(page).toHaveURL(/\/hi\/app/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByRole('navigation').first()).toContainText('आज');
  });

  test('Delete my account, then sign in and keep it', async ({ page }) => {
    await signIn(page, email);
    await page.goto(`${urls().web}/app/privacy`);
    await page.getByLabel('Confirm with your password').fill(PASSWORD);
    await page.getByRole('checkbox', { name: /erased after 30 days/ }).check();
    page.once('dialog', (d) => void d.accept()); // the final "are you sure?"
    await page.getByRole('button', { name: 'Delete my account' }).click();
    // Deletion signs you out everywhere.
    await page.waitForURL(/\/login|\/delete|\/$/);
    const token = await loginViaApi(person);
    expect((await api.get<{ status: string }>('/privacy/deletion', token)).status).toBe('scheduled');

    await signIn(page, email);
    const keep = page.getByRole('button', { name: /keep my account|cancel deletion/i }).first();
    await expect(keep).toBeVisible();
    await keep.click();
    await expect(keep).toBeHidden();
    const after = await loginViaApi(person);
    expect((await api.get<{ status: string }>('/privacy/deletion', after)).status).toBe('none');
  });
});
