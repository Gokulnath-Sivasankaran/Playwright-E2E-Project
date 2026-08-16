import { type Locator, type Page } from '@playwright/test';

export class HomePage {
  readonly page: Page;
  readonly heroTitle: Locator;
  readonly testingGuideButton: Locator;
  readonly bugHuntingButton: Locator;
  readonly documentationLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heroTitle = page.getByText('Practice Black Box Testing & Bug Hunting');
    this.testingGuideButton = page.getByRole('button', { name: 'Testing Guide' });
    this.bugHuntingButton = page.getByRole('button', { name: '🐛 Bug Hunting' });
    this.documentationLink = page.getByRole('link', { name: 'Documentation' });
  }

  async goto() {
    await this.page.goto('https://practicesoftwaretesting.com/');
  }
}
