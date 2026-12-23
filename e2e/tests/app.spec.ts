import { expect, test, type Page } from '@playwright/test';
import { api, readyPerson } from '../support/api';
import { PASSWORD } from '../support/ids';
import { urls } from '../support/stack';

interface SessionList {
  items: { clientId: string; status: string; totals: { setCount: number } }[];
}

async function signIn(page: Page, email: string) {
  await page.goto(urls().app);
  await page.getByRole('button', { name: 'I already have an account' }).click();
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /, Meera$/ })).toBeVisible();
}

/** Marks every visible set of the current exercise done, typing reps where the field is empty. */
async function logSets(page: Page, reps: string) {
  await expect(page.getByRole('button', { name: 'Mark set 1 done' })).toBeVisible();
  const fields = page.getByRole('textbox', { name: 'Reps' });
  for (let i = 0; i < (await fields.count()); i++) {
    const f = fields.nth(i);
    if (!(await f.inputValue())) await f.fill(reps);
  }
  const done = page.getByRole('button', { name: /^Mark set \d+ done$/ });
  for (let n = await done.count(); n > 0; n--) {
    await done.first().click();
    await expect(done).toHaveCount(n - 1);
  }
}

test('app (web build): workout with a dropped connection, food log, progress', async ({ page, context }) => {
  test.setTimeout(180_000);
  const person = await readyPerson('app');
  await signIn(page, person.email);

  // Workout (from the plan, so it doesn't depend on today being a training day): the first exercise online.
  await page.getByRole('tab', { name: /Workouts/ }).click();
  await page
    .getByRole('button', { name: /^Full body A\b/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page).toHaveURL(/\/workout\/session/);
  await logSets(page, '10');
  await expect(page.getByRole('button', { name: 'Mark set 1 not done' })).toBeVisible();

  // The connection drops: the next exercise is logged and the workout saved on the device.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Next exercise' }).click();
  await logSets(page, '8');
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Save workout' }).click();
  await expect(page.getByRole('heading', { name: 'Workout saved' }).first()).toBeVisible();
  await expect(page.getByText("Saved on this phone. It will upload when you're back online.")).toBeVisible();
  const offline = await api.get<SessionList>('/workout-sessions', person.accessToken);
  expect(offline.items).toHaveLength(0);

  // Back online: the app uploads it without being asked.
  await context.setOffline(false);
  await expect
    .poll(async () => (await api.get<SessionList>('/workout-sessions', person.accessToken)).items.length, {
      timeout: 30_000,
    })
    .toBe(1);
  const saved = (await api.get<SessionList>('/workout-sessions', person.accessToken)).items[0]!;
  // Both exercises' sets arrived, including the ones logged offline.
  expect(saved.totals.setCount).toBeGreaterThanOrEqual(3);

  // Food: breakfast as planned.
  await page.goto(`${urls().app}/diet`);
  await expect(page.getByRole('heading', { name: 'Diet' })).toBeVisible();
  await page.getByRole('button', { name: 'Ate as planned' }).first().click();
  await expect(page.getByLabel(/^Eaten [1-9]/).first()).toBeVisible();
  await expect
    .poll(async () => {
      const day = await api.get<{ meals: { slot: string; entries: unknown[] }[] }>(
        '/nutrition/day',
        person.accessToken,
      );
      return day.meals.find((m) => m.slot === 'breakfast')?.entries.length ?? 0;
    })
    .toBeGreaterThan(0);

  // Progress shows the workout.
  await page.goto(`${urls().app}/progress`);
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
  await page.getByRole('button', { name: 'Workout history and records' }).click();
  await expect(page.getByRole('heading', { name: 'History', exact: true })).toBeVisible();
  await expect(page.getByText(/^[3-9] sets · /).first()).toBeVisible();
});
