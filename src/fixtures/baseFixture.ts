import { test as base } from '@playwright/test';
import { HomePage } from '../pages/HomePage';

export type TestFixtures = {
  homePage: HomePage;
};

export const test = base.extend<TestFixtures>({
  homePage: async ({ page }, use) => {
    const homePage = new HomePage(page);
    await homePage.goto();
    await use(homePage);
    await page.close();
  },
});

export { expect } from '@playwright/test';
