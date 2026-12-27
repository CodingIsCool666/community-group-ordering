import { test, expect } from '@playwright/test';

const shouldRun = process.env.PLAYWRIGHT_E2E === 'true';

test.describe('Menu page', () => {
  test.skip(!shouldRun, 'Requires PLAYWRIGHT_E2E=true with the dev server running');

  test('shows menu categories and items', async ({ page }) => {
    await page.goto('/menu');
    await expect(page.getByText('Build your order')).toBeVisible();
    await expect(page.getByRole('button', { name: /Teriyaki Chicken/i })).toBeVisible();
  });
});
