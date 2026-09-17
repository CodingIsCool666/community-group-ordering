import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { EVENT_ID, ITEM_ID } from '../fixtures/menu-server';

// Run only through the isolated configuration, never against a production URL.
test.skip(({ baseURL }) => baseURL !== 'http://127.0.0.1:4400', 'Use playwright.menu.config.ts');

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'lang', value: 'en', url: 'http://127.0.0.1:4400' }]);
});

for (const width of [320, 390, 820, 1280]) {
  test(`menu and cart remain usable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/menu');
    const dish = page.getByRole('button', { name: 'Choose 鮮肉包 Pork buns', exact: true });
    await dish.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Order at least 4 of this item per selection.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Decrease quantity' }).click();
    await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('alert')).toContainText('requires at least 4');
    await dialog.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath(`composer-${width}.png`) });
    await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await dish.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width < 1024) {
      const cart = page.getByRole('button', { name: /View cart · 4/ });
      await expect(cart).toBeVisible();
      const box = await cart.boundingBox();
      expect(box!.height).toBeLessThan(80);
      expect(box!.width).toBeLessThan(width - 24);
      await page.screenshot({ path: testInfo.outputPath(`menu-${width}.png`) });
      await cart.click();
    }
    const cartArea = width < 1024 ? dialog : page.locator('aside');
    await expect(cartArea.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
    await expect(cartArea.getByRole('link', { name: 'Go to checkout' })).toHaveAttribute('href', `/checkout?event=${EVENT_ID}`);
    await cartArea.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(cartArea.getByText('No items yet. Add dishes from the menu.')).toBeVisible();
  });
}

for (const locale of ['zh-Hant', 'zh-Hans']) {
  test(`minimum feedback is translated in ${locale}`, async ({ page, context }, testInfo) => {
    await context.addCookies([{ name: 'lang', value: locale, url: 'http://127.0.0.1:4400' }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/menu');
    await page.getByRole('button', { name: /鮮肉包 Pork buns/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(locale === 'zh-Hant' ? '此餐點每種選項組合至少需訂購 4 份。' : '此餐点每种选项组合至少需订购 4 份。');
    const buttons = dialog.locator('button');
    await buttons.nth(1).click();
    await expect(dialog.getByRole('alert')).toContainText(locale === 'zh-Hant' ? '至少需訂購 4 份' : '至少需订购 4 份');
    await page.screenshot({ path: testInfo.outputPath(`minimum-${locale}.png`) });
  });
}

test('unrestricted items still allow one and larger minimums are reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Choose 榨菜肉絲', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(page.getByRole('button', { name: /View cart · 1/ })).toBeVisible();
  await page.getByRole('button', { name: 'Choose Party dumplings', exact: true }).click();
  await expect(dialog.getByText('Order at least 24 of this item per selection.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeDisabled();
  await dialog.getByRole('radio', { name: /Pork/ }).check();
  await dialog.getByLabel('Special instructions').fill('No utensils');
  await dialog.getByRole('button', { name: 'Increase quantity' }).click();
  await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(page.getByRole('button', { name: /View cart · 26/ })).toBeVisible();
  await page.getByRole('button', { name: /View cart · 26/ }).click();
  await expect(dialog.getByText('Filling: Pork', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Note: No utensils', { exact: true })).toBeVisible();
  await expect(dialog.getByText('$262.50', { exact: true })).toBeVisible();
});

test('an old below-minimum cart is blocked at cart and direct checkout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ eventId, itemId }) => {
    localStorage.setItem(`gather-scoped-cart-v1:${eventId}`, JSON.stringify({ version: 1, eventId, savedAt: Date.now(),
      lines: [{ lineId: 'old-line', itemId, quantity: 1, selections: [] }] }));
  }, { eventId: EVENT_ID, itemId: ITEM_ID });
  await page.goto('/menu');
  await page.getByRole('button', { name: /View cart · 1/ }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Go to checkout' })).toHaveAttribute('aria-disabled', 'true');
  await page.goto(`/checkout?event=${EVENT_ID}`);
  await expect(page.getByText('鮮肉包 Pork buns requires at least 4 per selection.')).toBeVisible();
  for (const button of await page.locator('button[type="submit"]').all()) await expect(button).toBeDisabled();
});

test('editing-mode checkout navigation keeps the existing order context', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/menu?event=${EVENT_ID}&editing=1`);
  await page.getByRole('button', { name: 'Choose 鮮肉包 Pork buns', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.getByRole('button', { name: /View cart · 4/ }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Go to checkout' })).toHaveAttribute('href', `/checkout?event=${EVENT_ID}&editing=1`);
});

for (const width of [390, 1280]) {
  test(`category chips follow navigation and scrolling at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/menu');
    const nav = page.getByRole('navigation', { name: 'Categories', exact: true });
    const chips = nav.getByRole('link');
    await expect(chips.first()).toHaveAttribute('aria-current', 'location');
    await expect(chips.first()).toHaveCSS('cursor', 'pointer');
    expect((await chips.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await chips.nth(2).click();
    await expect(chips.nth(2)).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('#category-category-1')).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width < 1024) {
      await expect.poll(async () => {
        const chip = await chips.nth(2).boundingBox();
        const container = await nav.boundingBox();
        return Boolean(chip && container && chip.x >= container.x && chip.x + chip.width <= container.x + container.width);
      }).toBe(true);
    }
    await page.screenshot({ path: testInfo.outputPath(`category-chips-${width}.png`) });
    await page.locator('section[id^="category-"]').first().evaluate((section) => section.scrollIntoView({ behavior: 'instant', block: 'start' }));
    await expect(chips.first()).toHaveAttribute('aria-current', 'location');
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`dialog motion preserves focus, scrolling, and quantity with ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/menu');
    const dish = page.getByRole('button', { name: 'Choose 榨菜肉絲', exact: true });
    await dish.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAttribute('data-state', 'open');
    await expect(dialog).toHaveCSS('animation-name', reducedMotion === 'reduce' ? 'none' : 'menu-panel-in');
    await expect(page.locator('body')).toHaveCSS('position', 'fixed');
    await dialog.getByRole('button', { name: 'Increase quantity' }).click();
    await dialog.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(dialog.getByRole('button', { name: 'Increase quantity' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(dish).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('position', 'fixed');
    await dish.click();
    await expect(dialog.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
    // Shift+Tab from the panel must wrap inside it, never back to the menu.
    await dialog.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    const cart = page.getByRole('button', { name: /View cart · 1/ });
    await expect(cart).toHaveCSS('animation-name', reducedMotion === 'reduce' ? 'none' : 'menu-rise-in');
    await cart.click();
    await dialog.getByRole('button', { name: 'Close cart' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(cart).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('position', 'fixed');
  });
}

test('admin can save a minimum and clear it back to optional', async ({ page, context }) => {
  const token = createHash('sha256').update('menu-fixture-passcode').update('fixture-service-key').digest('hex');
  await context.addCookies([{ name: 'admin_session', value: token, url: 'http://127.0.0.1:4400' }]);
  await page.goto('/admin/menu');
  const card = page.locator('div.rounded-2xl').filter({ has: page.getByRole('heading', { name: '鮮肉包 Pork buns', exact: true }) });
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  const minimum = card.locator('input[name="min_quantity"]');
  await expect(minimum).toHaveValue('4');
  await minimum.fill('6');
  await card.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(card.getByText('Minimum 6 per selection', { exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  await minimum.fill('');
  await card.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(card.getByText('Minimum 6 per selection', { exact: true })).not.toBeVisible();
  await page.reload();
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  await expect(minimum).toHaveValue('');
  await expect(page.locator('form').filter({ has: page.getByRole('heading', { name: 'Add a dish', exact: true }) }).first().locator('input[name="min_quantity"]')).toHaveValue('');
});
