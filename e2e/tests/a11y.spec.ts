import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { firstSignIn } from '../support/admin';
import { readyPerson } from '../support/api';
import { PASSWORD } from '../support/ids';
import { urls } from '../support/stack';

/** Fails on serious or critical axe violations (WCAG 2.2 A/AA rules), listing them readably. */
async function audit(page: Page, label: string) {
  await page.waitForLoadState('networkidle').catch(() => {});
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const report = bad.map(
    (v) => `${v.impact} ${v.id}: ${v.help}\n${v.nodes.map((n) => `    ${n.target.join(' ')}`).join('\n')}`,
  );
  expect.soft(report, `${label} (${page.url()})`).toEqual([]);
}

test.describe('accessibility (axe: no serious or critical violations)', () => {
  test('website, public pages', async ({ page }) => {
    for (const path of [
      '/',
      '/exercises',
      '/exercises/arnold-press',
      '/foods/almonds',
      '/pricing',
      '/login',
      '/register',
      '/delete-account',
      '/hi',
    ]) {
      await page.goto(`${urls().web}${path}`);
      await audit(page, `web ${path}`);
    }
  });

  test('website, signed in', async ({ page }) => {
    const person = await readyPerson('a11y-web');
    await page.goto(`${urls().web}/login`);
    await page.getByLabel('Email').fill(person.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/app/);
    for (const path of [
      '/app',
      '/app/meals',
      '/app/food',
      '/app/progress',
      '/app/reports',
      '/app/privacy',
      '/app/help',
      '/app/settings',
      '/app/billing',
    ]) {
      await page.goto(`${urls().web}${path}`);
      await audit(page, `web ${path}`);
    }
  });

  test('admin dashboard', async ({ page }) => {
    await page.goto(`${urls().admin}/login`);
    await audit(page, 'admin /login');
    const person = await readyPerson('a11y-admin-target');
    await firstSignIn(page, 'a11y-admin', 'super_admin');
    for (const path of [
      '/',
      '/users',
      `/users/${person.userId}`,
      '/content',
      '/content/foods',
      '/content/foods/almonds',
      '/settings',
      '/settings/ai.dailyBudgetUsd',
      '/support',
      '/audit',
      '/staff',
    ]) {
      await page.goto(`${urls().admin}${path}`);
      await audit(page, `admin ${path}`);
    }
  });

  test('app (web build)', async ({ page }) => {
    await page.goto(urls().app);
    await audit(page, 'app welcome');
    await page.getByRole('button', { name: 'I already have an account' }).click();
    await audit(page, 'app sign-in');
    const person = await readyPerson('a11y-app');
    await page.getByRole('textbox', { name: 'Email' }).fill(person.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: /, Meera$/ })).toBeVisible();
    for (const path of ['/', '/workouts', '/diet', '/progress', '/profile']) {
      await page.goto(`${urls().app}${path}`);
      await page.waitForTimeout(1000);
      await audit(page, `app ${path}`);
    }
  });
});
