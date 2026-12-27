import { test, expect } from '@playwright/test';

const shouldRun = process.env.PLAYWRIGHT_E2E === 'true';

test.describe('Checkout flow', () => {
  test.skip(!shouldRun, 'Requires PLAYWRIGHT_E2E=true with the dev server running');

  test('adds an item to the cart and submits an order', async ({ page }) => {
    await page.goto('/menu');
    await page.getByRole('button', { name: /Teriyaki Chicken/i }).click();
    await page.getByRole('button', { name: /Add \$/ }).click();
    await expect(page.getByText(/1 line/)).toBeVisible();

    await page.route('**/api/orders', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ orderId: 'playwright-order' }),
        });
      } else {
        await route.fallback();
      }
    });

    await page.goto('/checkout');
    await page.getByLabel(/Name/).fill('Playwright Tester');
    await page.getByLabel(/Email/).fill('playwright@example.com');
    await page.getByRole('button', { name: /Place order/ }).click();
    await expect(page).toHaveURL(/\/success\?orderId=playwright-order$/);
  });
});
