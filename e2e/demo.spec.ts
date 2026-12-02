import { expect, test } from '@playwright/test';

test('health endpoint reports ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  await expect(response.json()).resolves.toMatchObject({ status: 'ok', service: 'devpulse' });
});

test('protected pages require a session', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Sign in to DevPulse' })).toBeVisible();
});

test('demo user can use mood, focus, and the labelled offline review', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@example.com');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /hello, demo developer/i })).toBeVisible();
  await expect(page.getByText(/not calculated from your activity/i)).toBeVisible();

  await page.getByRole('link', { name: 'Mood Companion' }).click();
  const moodBodies: string[] = [];
  await page.route('**/api/mood/suggestions', async (route) => {
    const payload = route.request().postDataJSON() as { message?: string };
    moodBodies.push(payload.message ?? '');

    if (moodBodies.length === 1) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'The mood companion could not prepare suggestions.',
          code: 'mood_unavailable',
        }),
      });
      return;
    }

    await route.fallback();
  });
  await page.getByLabel(/how is the work feeling/i).fill('I am stuck on a bug');
  await page.getByRole('button', { name: /get three suggestions/i }).click();
  await expect(page.getByText(/could not prepare suggestions/i)).toBeVisible();
  await page.getByLabel(/how is the work feeling/i).fill('edited after the failure');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  expect(moodBodies.slice(0, 2)).toEqual(['I am stuck on a bug', 'I am stuck on a bug']);

  await page.getByRole('button', { name: /preview error state/i }).click();
  await expect(page.getByText(/could not answer/i)).toBeVisible();
  await page.getByLabel(/how is the work feeling/i).fill('I need focus');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText(/could not answer/i)).toBeVisible();
  await page.getByRole('button', { name: /get three suggestions/i }).click();
  await expect(page.getByRole('article')).toHaveCount(3);

  await page.getByRole('link', { name: 'Focus Planner' }).click();
  await expect(page.getByRole('button', { name: /remove/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('button', { name: 'Remove new task' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove new task' }).click();
  await expect(page.getByRole('button', { name: /remove/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Build the plan' }).click();
  await expect(page.getByText(/minutes of work/i)).toBeVisible();
  const checkbox = page.getByRole('checkbox', { name: 'Done' }).first();
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('devpulse.focus.completion')))
    .toBeNull();
  await page.reload();
  await expect(page.getByText(/schedule appears here/i)).toBeVisible();
  await page.getByRole('button', { name: 'Build the plan' }).click();
  await expect(page.getByRole('checkbox', { name: 'Done' }).first()).not.toBeChecked();

  await page.getByRole('link', { name: 'PR Review' }).click();
  await page
    .getByLabel('Public GitHub pull request URL')
    .fill('https://github.com/vercel/next.js/pull/1');
  await page.getByRole('button', { name: 'Review pull request' }).click();
  await expect(page.getByText('Offline GitHub demonstration')).toBeVisible();
  await expect(page.getByText('Mock AI demonstration', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'AI recommendation' })).toBeVisible();
  await expect(page.getByText(/not a GitHub review action/i)).toBeVisible();
  await expect(page.getByText(/not permanently saved/i).first()).toBeVisible();
});
