import { expect, test } from '@playwright/test';
import { InventoryPage, LoginPage } from './pages';

// These tests are about logging in, so they start without the saved session.
test.use({ storageState: { cookies: [], origins: [] } });

test('valid user logs in', async ({ page }) => {
  const login = new LoginPage(page);
  await login.open();
  await login.login('standard_user');
  await expect(page).toHaveURL(/\/inventory\.html$/);
  await expect(new InventoryPage(page).title).toHaveText('Products');
});

test('locked out user sees an error', async ({ page }) => {
  const login = new LoginPage(page);
  await login.open();
  await login.login('locked_out_user');
  await expect(login.error).toHaveText('Epic sadface: Sorry, this user has been locked out.');
});

test('empty form shows an error', async ({ page }) => {
  const login = new LoginPage(page);
  await login.open();
  await login.submit();
  await expect(login.error).toHaveText('Epic sadface: Username is required');
});
