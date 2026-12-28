import { expect, test as setup } from '@playwright/test';
import { SESSION_FILE } from '../../playwright.config';
import { LoginPage } from './pages';

setup('log in once and save the session', async ({ page }) => {
  const login = new LoginPage(page);
  await login.open();
  await login.login('standard_user');
  await expect(page).toHaveURL(/\/inventory\.html$/);
  await page.context().storageState({ path: SESSION_FILE });
});
