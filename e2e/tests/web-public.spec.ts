import { expect, test } from '@playwright/test';
import { api, loginViaApi, readyPerson } from '../support/api';
import { linkIn, waitForEmail } from '../support/mail';
import { urls } from '../support/stack';

test.describe('public website', () => {
  test('home, an exercise and a food page render with structured data', async ({ page }) => {
    await page.goto(urls().web);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Indian homes');
    await expect(page.locator('link[rel="alternate"][hreflang="hi"]')).toHaveCount(1);

    await page.goto(`${urls().web}/exercises/arnold-press`);
    await expect(page.getByRole('heading', { level: 1, name: 'Arnold Press' })).toBeVisible();
    const exerciseLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(exerciseLd.join('')).toContain('Arnold Press');

    await page.goto(`${urls().web}/foods/almonds`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Almonds');
    await expect(page.getByRole('row', { name: /^Protein/ })).toContainText('21.2 g');
    const foodLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('');
    expect(foodLd).toContain('NutritionInformation');
  });

  test('the Hindi site mirrors the English one', async ({ page }) => {
    await page.goto(`${urls().web}/foods/almonds`);
    await page
      .getByRole('link', { name: /हिन्दी|हिंदी/ })
      .first()
      .click();
    await expect(page).toHaveURL(`${urls().web}/hi/foods/almonds`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('बादाम');
  });

  test('sitemap and robots', async ({ request }) => {
    const sitemap = await request.get(`${urls().web}/sitemap.xml`);
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain(`${urls().web}/foods/almonds`);
    expect(xml).toContain(`${urls().web}/exercises/arnold-press`);
    expect(xml).toContain('hreflang="hi"');

    const robots = await (await request.get(`${urls().web}/robots.txt`)).text();
    expect(robots).toContain(`Sitemap: ${urls().web}/sitemap.xml`);
    expect(robots).toMatch(/Disallow: \/app/);
  });

  test('someone without the app can request deletion by email', async ({ page }) => {
    const person = await readyPerson('public-deletion');
    await page.goto(`${urls().web}/delete-account`);
    await page.getByLabel(/email/i).fill(person.email);
    await page.getByRole('button', { name: /send|request|continue/i }).click();
    await expect(page.getByRole('status').or(page.getByRole('alert')).first()).toContainText(/email|inbox/i);

    const mail = await waitForEmail(person.email, /delet/i);
    const link = linkIn(mail, `${urls().web}/delete-account/confirm?token=`);
    await page.goto(link);
    await page.getByRole('button', { name: /delete|confirm/i }).click();
    await expect(page.getByText(/30 days|scheduled/i).first()).toBeVisible();

    // Signing in still works during the grace period, and shows the date.
    const token = await loginViaApi(person);
    const status = await api.get<{ status: string; scheduledFor?: string }>('/privacy/deletion', token);
    expect(status.status).toBe('scheduled');
    expect(status.scheduledFor).toBeTruthy();

    // The link is single-use.
    await page.goto(link);
    await page.getByRole('button', { name: /delete|confirm/i }).click();
    await expect(page.getByText(/expired|already been used|invalid/i).first()).toBeVisible();
  });
});
