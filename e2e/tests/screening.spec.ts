import { expect, test } from '@playwright/test';

const email = `ui${Date.now()}@example.org`;
const password = 'synthetic-pass-1';

test('register, screen, save, reload, sign out and back in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign Up' }).first().click();
  await page.locator('#auth-name').fill('UI Test');
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.getByRole('button', { name: /Create Account/ }).click();

  await page.locator('#load-borderline-btn').click();
  await page.locator('#submit-prediction-btn').click();
  const saved = page.locator('#save-confirmation');
  await expect(saved).toContainText('Saved to your history as screening #');
  await expect(page.locator('#results-section')).toContainText('53.9');

  await page.reload();
  await page.locator('#history-nav-btn').click();
  await expect(page.locator('#history-table')).toContainText('#');

  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.locator('#history-nav-btn')).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign In' }).first().click();
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.getByRole('button', { name: /Sign In & Open/ }).click();
  await page.locator('#history-nav-btn').click();
  await page.getByRole('button', { name: 'View', exact: true }).first().click();
  await expect(page.locator('#screening-detail')).toContainText('Risk probability: 53.9%');
});

test('wrong password is rejected in the UI', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign In' }).first().click();
  await page.locator('#auth-email').fill('nobody@example.org');
  await page.locator('#auth-password').fill('not-the-password');
  await page.getByRole('button', { name: /Sign In & Open/ }).click();
  await expect(page.getByRole('alert')).toContainText('Incorrect email or password');
});
