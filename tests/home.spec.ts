import { test, expect } from '../src/fixtures/baseFixture';


test('home page shows key details', async ({ homePage }) => {

  await expect(homePage.page).toHaveTitle('Practice Software Testing - Toolshop - v5.0');
  await expect(homePage.heroTitle).toBeVisible();
  await expect(homePage.heroTitle).toHaveText('Practice Black Box Testing & Bug Hunting');
  await expect(homePage.testingGuideButton).toBeVisible();
  await expect(homePage.bugHuntingButton).toBeVisible();
  await expect(homePage.documentationLink).toHaveAttribute('href', /practice-software-testing/);
});

 