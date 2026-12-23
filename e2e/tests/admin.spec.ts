import { expect, test, type Browser, type Page } from '@playwright/test';
import { firstSignIn, stepUp, type StaffMember } from '../support/admin';
import { readyPerson } from '../support/api';
import { expireStepUp } from '../support/db';
import { PASSWORD } from '../support/ids';
import { urls } from '../support/stack';

test.describe.configure({ mode: 'serial' });

/** A staff browser page that accepts the console's "are you sure?" prompts. */
async function consolePage(browser: Browser) {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  return page;
}

async function webSignIn(page: Page, email: string) {
  await page.goto(`${urls().web}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const action = (page: Page, heading: string) =>
  page
    .getByRole('complementary', { name: 'Actions' })
    .locator('section, div')
    .filter({
      has: page.getByRole('heading', { name: heading, exact: true }),
    })
    .last();

test.describe('admin dashboard', () => {
  let admin: StaffMember;
  let editor: StaffMember;
  let adminPage: Page;
  let editorPage: Page;
  let member: Awaited<ReturnType<typeof readyPerson>>;
  const subject = `Reminder times ${Date.now().toString(36)}`;

  test.beforeAll(async ({ browser }) => {
    member = await readyPerson('admin-target');
    adminPage = await consolePage(browser);
    editorPage = await consolePage(browser);
  });
  test.afterAll(async () => {
    await adminPage.close();
    await editorPage.close();
  });

  test('bootstrap staff: temporary password → own password → authenticator → recovery codes', async () => {
    admin = await firstSignIn(adminPage, 'admin', 'super_admin');
    await expect(adminPage.getByRole('navigation').first()).toContainText('Users');
    editor = await firstSignIn(editorPage, 'editor', 'content_manager');
  });

  test('find a user, reveal their details with step-up', async () => {
    const page = adminPage;
    await page.goto(`${urls().admin}/users`);
    await page.getByRole('searchbox', { name: 'Email or user id' }).fill(member.email);
    await page.getByRole('button', { name: 'Search' }).click();
    const rows = page.getByRole('row').filter({ hasText: '•••' });
    await expect(rows).toHaveCount(1);
    // Emails stay masked in lists.
    await expect(page.getByRole('main')).not.toContainText(member.email);
    await rows.getByRole('link').first().click();
    await expect(page).toHaveURL(new RegExp(`/users/${member.userId}`));

    expireStepUp(); // so the action has to ask for a fresh code
    const reveal = action(page, 'Reveal personal details');
    await reveal.getByLabel('Reason (for the audit log)').fill('E2E: confirming identity for a ticket');
    await reveal.getByRole('button', { name: 'Reveal' }).click();
    await stepUp(page, admin);
    await expect(page.getByRole('main')).toContainText(member.email);
  });

  test('suspend → the person sees the suspended message → lift it', async ({ browser }) => {
    const page = adminPage;
    await page.goto(`${urls().admin}/users/${member.userId}`);
    const suspend = action(page, 'Suspend');
    await suspend.getByLabel('Reason (for the audit log)').fill('E2E: suspension check');
    await suspend.getByRole('button', { name: 'Suspend account' }).click();
    await expect(action(page, 'Lift suspension')).toBeVisible();
    await expect(action(page, 'Lift suspension').getByLabel('Reason (for the audit log)')).toHaveValue('');

    const web = await browser.newPage();
    await webSignIn(web, member.email);
    await expect(web.getByText('This account is suspended, so it can’t sign in.')).toBeVisible();

    const lift = action(page, 'Lift suspension');
    await lift.getByLabel('Reason (for the audit log)').fill('E2E: lifting');
    await lift.getByRole('button', { name: 'Lift suspension' }).click();
    await expect(action(page, 'Suspend')).toBeVisible();

    await webSignIn(web, member.email);
    await web.waitForURL(/\/app/);
    await web.close();
  });

  test('content: editor drafts and submits; the editor can’t publish; an admin publishes; the website updates', async ({
    browser,
  }) => {
    const path = '/content/foods/amaranth-leaves';
    const newName = `Amaranth leaves (chaulai) ${Date.now().toString(36)}`;

    await editorPage.goto(`${urls().admin}${path}`);
    // A rerun against a kept stack may find an open draft; carry on with it.
    // The click can land before the page hydrates, so retry until the draft opens.
    const start = editorPage.getByRole('button', { name: 'Start a draft' });
    await expect(async () => {
      if (await start.isVisible()) await start.click();
      await expect(editorPage.getByRole('link', { name: /^Draft r\d+/ })).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 30_000 });
    await editorPage.getByRole('group', { name: 'Name', exact: true }).getByLabel('English en').fill(newName);
    await editorPage.getByRole('button', { name: 'Save draft' }).click();
    await expect(editorPage.getByText(/^Saved./)).toBeVisible();
    await editorPage.getByRole('button', { name: 'Submit for review' }).click();
    await expect(editorPage.getByRole('heading', { name: /in review/i })).toBeVisible();
    await expect(editorPage.getByRole('button', { name: 'Approve and publish' })).toHaveCount(0);

    const web = await browser.newPage();
    await web.goto(`${urls().web}/foods/amaranth-leaves`);
    await expect(web.getByRole('heading', { level: 1 })).not.toContainText(newName);

    await adminPage.goto(`${urls().admin}${path}`);
    await adminPage.getByLabel(/Review note/).fill('E2E: checked');
    await adminPage.getByRole('button', { name: 'Approve and publish' }).click();
    await expect(adminPage.getByRole('link', { name: /Draft/ })).toHaveCount(0);

    // The API calls the website's revalidation hook; the page changes without a rebuild.
    await expect(async () => {
      await web.reload();
      await expect(web.getByRole('heading', { level: 1 })).toContainText(newName, { timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await web.close();
  });

  test('remote config: change with step-up, then roll back', async () => {
    const page = adminPage;
    await page.goto(`${urls().admin}/settings/ai.dailyBudgetUsd`);
    const value = page.getByRole('spinbutton', { name: 'Value' });
    const before = await value.inputValue();

    expireStepUp();
    await value.fill('7');
    await page.getByLabel('Reason (for the audit log)').first().fill('E2E: budget change');
    await page.getByRole('button', { name: 'Save (needs a fresh code)' }).click();
    await stepUp(page, admin);
    await page.reload();
    await expect(value).toHaveValue('7');

    await value.fill('8');
    await page.getByLabel('Reason (for the audit log)').first().fill('E2E: second change');
    await page.getByRole('button', { name: 'Save (needs a fresh code)' }).click();
    await page.reload();
    await expect(value).toHaveValue('8');

    const history = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'History' }) });
    const first = history.getByRole('listitem').filter({ hasText: 'E2E: budget change' });
    await first.getByLabel('Reason for the rollback').fill('E2E: rolling back');
    await first.getByRole('button', { name: /Roll back to v\d+/ }).click();
    await page.reload();
    await expect(value).toHaveValue('7');
    expect(before).not.toBe('7');
  });

  test('support: reply to a ticket from the website; the person sees it', async ({ browser }) => {
    const web = await browser.newPage();
    await webSignIn(web, member.email);
    await web.waitForURL(/\/app/);
    await web.goto(`${urls().web}/app/help`);
    const form = web.getByRole('form', { name: 'Contact support' });
    await form.getByLabel('Subject').fill(subject);
    await form.getByLabel('What is it about?').selectOption({ index: 1 });
    await form.getByRole('textbox', { name: /Message/ }).fill('Can I change my reminder times?');
    await form.getByRole('button', { name: 'Send' }).click();
    await expect(web.getByRole('heading', { level: 1, name: subject })).toBeVisible();
    const ticketUrl = web.url();

    await adminPage.goto(`${urls().admin}/support`);
    await adminPage.getByRole('link', { name: subject }).click();
    await adminPage.getByLabel('Message').fill('Yes: Settings → Reminders in the app.');
    await adminPage.getByRole('button', { name: 'Send' }).click();
    await expect(adminPage.getByRole('main')).toContainText('Settings → Reminders');

    await web.goto(ticketUrl);
    await expect(web.getByRole('main')).toContainText('Yes: Settings → Reminders in the app.');
    await web.close();
  });

  test('audit: the hash chain verifies', async () => {
    await adminPage.goto(`${urls().admin}/audit`);
    await expect(adminPage.getByRole('link', { name: 'user.suspended' }).first()).toBeVisible();
    await adminPage.getByRole('button', { name: 'Verify the hash chain' }).click();
    await expect(adminPage.getByText(/Chain intact: \d+ entries checked/)).toBeVisible();
  });
});
