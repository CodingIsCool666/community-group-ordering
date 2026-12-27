import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { EVENT_ID, SECOND_EVENT_ID, SOLD_OUT_ID, LIMITED_ID, UNLIMITED_ID, CATEGORY_ID } from '../fixtures/inventory-server';

const base = 'http://127.0.0.1:4410';
const limitedName = 'Cabbage dumplings 高麗菜水餃';
const soldOutName = 'Pork dumplings 豬肉水餃';
const unlimitedName = 'Vegetable buns 蔬菜包';

test.skip(({ baseURL }) => baseURL !== base, 'Run with playwright.inventory.config.ts (local fixture only).');
test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'lang', value: 'en', url: base }]);
});

const dish = (page: Page, name: string) => page.locator('.menu-dish-card').filter({ hasText: name });
const eventCard = (page: Page, name: string) => page.locator('div.rounded-2xl')
  .filter({ has: page.getByRole('heading', { name, exact: true }) });

async function signInAsAdmin(context: BrowserContext) {
  const token = createHash('sha256').update('inventory-fixture-passcode').update('fixture-service-key').digest('hex');
  await context.addCookies([{ name: 'admin_session', value: token, url: base }]);
}

async function addLimitedItem(page: Page, note?: string) {
  await dish(page, limitedName).click();
  const dialog = page.getByRole('dialog');
  if (note) await dialog.getByLabel('Special instructions').fill(note);
  await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(dialog).not.toBeVisible();
}

for (const width of [320, 390, 1280]) {
  test(`menu, category navigation, and cart work at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/menu?event=${EVENT_ID}`);
    await expect(dish(page, soldOutName)).toBeDisabled();
    await expect(dish(page, soldOutName)).toContainText('Sold out');
    await expect(page.getByText(/Everyone is ordering|See what everyone ordered|group discount|total orders|大家都在點餐|看看大家點了什麼/i)).toHaveCount(0);
    const categories = page.getByRole('navigation', { name: 'Categories', exact: true });
    await expect(categories).toBeVisible();
    expect((await categories.getByRole('link').first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await addLimitedItem(page);
    await dish(page, limitedName).scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const cartButton = page.getByRole('button', { name: /View cart · 1/ });
    if (width < 1024) {
      await expect(cartButton).toBeVisible();
      const bounds = (await cartButton.boundingBox())!;
      expect(bounds.height).toBeLessThan(80);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
      expect(bounds.y).toBeGreaterThan(650);
    }
    await page.screenshot({ path: testInfo.outputPath(`menu-${width}.png`) });
    if (width < 1024) await cartButton.click();
    const cart = width < 1024 ? page.getByRole('dialog') : page.locator('aside');
    await expect(cart.getByText(`1 × ${limitedName}`, { exact: true })).toBeVisible();
    await cart.getByRole('button', { name: 'Increase quantity', exact: true }).click();
    await expect(cart.getByText(`2 × ${limitedName}`, { exact: true })).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Increase quantity', exact: true })).toBeDisabled();
    await expect(cart.getByRole('button', { name: 'Go to checkout', exact: true })).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath(`cart-${width}.png`) });
    await cart.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(cart.getByText('No items yet. Add dishes from the menu.', { exact: true })).toBeVisible();
    if (width < 1024) await cart.getByRole('button', { name: 'Close cart' }).click();
    await categories.getByRole('link').last().click();
    await expect(categories.getByRole('link').last()).toHaveAttribute('aria-current', 'location');
    await expect(page.getByRole('heading', { name: 'Bakery 糕點', exact: true })).toBeInViewport();
  });
}

test('all cart variants share the same item cap; removing a variant releases capacity', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/menu?event=${EVENT_ID}`);
  await addLimitedItem(page, 'First bag');
  await dish(page, limitedName).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
  await dialog.getByLabel('Special instructions').fill('Second bag');
  await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(dish(page, limitedName)).toBeDisabled();
  await expect(dish(page, limitedName)).toContainText('In your cart');
  await expect(dish(page, limitedName)).not.toContainText('Sold out');
  await page.getByRole('button', { name: /View cart · 2/ }).click();
  await expect(dialog.getByText('Note: First bag', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Note: Second bag', { exact: true })).toBeVisible();
  for (const button of await dialog.getByRole('button', { name: 'Increase quantity' }).all()) await expect(button).toBeDisabled();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).first().click();
  await dialog.getByRole('button', { name: 'Close cart' }).click();
  await expect(dish(page, limitedName)).toBeEnabled();
});

test('one event selling out does not exhaust another event', async ({ page, request }) => {
  const first = await request.get(`/api/events/${EVENT_ID}/availability`);
  const second = await request.get(`/api/events/${SECOND_EVENT_ID}/availability`);
  expect(first.ok()).toBe(true);
  expect(second.ok()).toBe(true);
  expect((await first.json()).data).toMatchObject({ [SOLD_OUT_ID]: 0, [LIMITED_ID]: 2, [UNLIMITED_ID]: null });
  expect((await second.json()).data).toMatchObject({ [SOLD_OUT_ID]: 20, [LIMITED_ID]: 20, [UNLIMITED_ID]: null });
  await page.goto(`/menu?event=${SECOND_EVENT_ID}`);
  await expect(dish(page, soldOutName)).toBeEnabled();
  await dish(page, soldOutName).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Add to cart', exact: true })).toBeEnabled();
});

test('unlimited item modifiers, notes, and price still work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/menu?event=${EVENT_ID}`);
  await dish(page, unlimitedName).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Add to cart', exact: true })).toBeDisabled();
  await dialog.getByRole('radio', { name: /Chili/ }).check();
  await dialog.getByLabel('Special instructions').fill('Separate sauce');
  await dialog.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(dialog.getByRole('button', { name: 'Increase quantity' })).not.toHaveAttribute('aria-busy', 'true');
  await dialog.getByRole('button', { name: 'Increase quantity' }).click();
  await dialog.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', { name: /View cart · 3/ }).click();
  await expect(dialog.getByText('Sauce: Chili', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Note: Separate sauce', { exact: true })).toBeVisible();
  await expect(dialog.getByText('$31.50', { exact: true }).first()).toBeVisible();
});

for (const locale of ['en', 'zh-Hant', 'zh-Hans']) {
  test(`sold out and checkout conflict are localized in ${locale} and preserve the cart`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/menu?event=${EVENT_ID}`);
    await addLimitedItem(page);
    await page.locator('aside').getByRole('button', { name: 'Go to checkout', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/checkout\\?event=${EVENT_ID}`));
    await page.getByRole('combobox', { name: 'Language selector' }).selectOption(locale);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await page.route('**/api/orders', (route) => route.fulfill({
      status: 409, contentType: 'application/json',
      body: JSON.stringify({ code: 'ITEM_QUANTITY_UNAVAILABLE', error: 'One or more items are sold out or no longer available in the quantity selected. Please update your cart.' }),
    }));
    await page.locator('#customer_name').fill('Fixture Customer');
    await page.locator('#customer_phone').fill('2025550146');
    await page.locator('button[type="submit"]:visible').click();
    const expected = locale === 'en'
      ? 'One or more items are sold out or no longer available in the quantity selected. Please update your cart.'
      : locale === 'zh-Hant' ? '部分餐點已售完或供應量不足，請調整購物車。' : '部分餐点已售完或供应量不足，请调整购物车。';
    await expect(page.locator('#checkout-form').getByRole('alert')).toContainText(expected);
    await expect(page.getByText(`1 × ${limitedName}`, { exact: true })).toBeVisible();
    await page.locator(`a[href="/menu?event=${EVENT_ID}"]`).first().click();
    await expect(dish(page, soldOutName)).toBeDisabled();
    await expect(dish(page, soldOutName)).toContainText(locale === 'en' ? 'Sold out' : '已售完');
    await expect(page.locator('aside').getByText(`1 × ${limitedName}`, { exact: true })).toBeVisible();
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`dialog motion honors ${reducedMotion} and restores focus`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/menu?event=${EVENT_ID}`);
    const card = dish(page, limitedName);
    await card.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveCSS('animation-name', reducedMotion === 'reduce' ? 'none' : 'menu-panel-in');
    await expect(page.locator('body')).toHaveCSS('position', 'fixed');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(card).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('position', 'fixed');
  });
}

test('successful checkout uses the transactional RPC and shows confirmation', async ({ page, request }) => {
  await request.post('http://127.0.0.1:4411/fixture/checkout', { data: { mode: 'success' } });
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/menu?event=${EVENT_ID}`);
    await addLimitedItem(page, 'Separate bag');
    await page.locator('aside').getByRole('button', { name: 'Go to checkout', exact: true }).click();
    await page.locator('#customer_name').fill('Fixture Customer');
    await page.locator('#customer_phone').fill('2025550146');
    await page.locator('button[type="submit"]:visible').click();
    await expect(page).toHaveURL(/\/success\?code=901/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Order confirmed', exact: true })).toBeVisible();
    await expect(page.getByText('901', { exact: true })).toBeVisible();
    const payload = await (await request.get('http://127.0.0.1:4411/fixture/checkout')).json();
    expect(payload.p_order).toMatchObject({ event_id: EVENT_ID, customer_name: 'Fixture Customer', subtotal_cents: 1000, total_cents: 1000 });
    expect(payload.p_items).toHaveLength(1);
    expect(payload.p_items[0]).toMatchObject({ item_id: LIMITED_ID, qty: 1, unit_price_cents: 1000 });
    expect(payload.p_options[0]).toMatchObject({ order_item_id: payload.p_items[0].id, label_snapshot: 'Order Note: Separate bag' });
    expect(payload.p_allow_duplicate_order).toBe(false);
  } finally {
    await request.post('http://127.0.0.1:4411/fixture/checkout', { data: { mode: 'reject' } });
  }
});

test('orders API maps a database stock conflict to a safe 409 response', async ({ request }) => {
  await request.post('http://127.0.0.1:4411/fixture/checkout', { data: { mode: 'stock-conflict' } });
  try {
    const response = await request.post('/api/orders', { data: {
      event_id: EVENT_ID, customer_name: 'Fixture Customer', customer_phone: '2025550146',
      items: [{ item_id: LIMITED_ID, qty: 1, selected_option_value_ids: [] }],
    } });
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({
      code: 'ITEM_QUANTITY_UNAVAILABLE',
      error: 'One or more items are sold out or no longer available in the quantity selected. Please update your cart.',
    });
  } finally {
    await request.post('http://127.0.0.1:4411/fixture/checkout', { data: { mode: 'reject' } });
  }
});

test('admin cap can be saved as zero and cleared back to unlimited', async ({ page, context }) => {
  await signInAsAdmin(context);
  await page.goto('/admin/menu');
  const newItem = page.locator(`#new-item-${CATEGORY_ID}`);
  await expect(newItem.getByLabel('Default quantity limit per window (optional)')).toHaveValue('');
  const card = page.locator('div.rounded-2xl').filter({ has: page.getByRole('heading', { name: limitedName, exact: true }) });
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  const limit = card.getByLabel('Default quantity limit per window (optional)');
  await expect(limit).toHaveValue('20');
  await limit.fill('0');
  await card.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(card.getByText('Default per window: 0', { exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Edit details', exact: true }).click();
  await limit.fill('');
  await card.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(card.getByText('Default per window: Unlimited', { exact: true })).toBeVisible();
});

test('admin manages independent item limits for simultaneous ordering windows', async ({ page, context, request }) => {
  await signInAsAdmin(context);
  await page.goto('/admin/events');
  const saturday = eventCard(page, 'Saturday pickup');
  const sunday = eventCard(page, 'Sunday pickup');
  const settingLabel = `Limit setting for ${unlimitedName}`;
  const quantityLabel = `Quantity limit for ${unlimitedName}`;
  await saturday.getByText('Item limits', { exact: true }).click();
  await sunday.getByText('Item limits', { exact: true }).click();
  await expect(saturday.getByLabel(settingLabel, { exact: true })).toHaveValue('default');
  await expect(sunday.getByLabel(settingLabel, { exact: true })).toHaveValue('default');

  try {
    await saturday.getByLabel(settingLabel, { exact: true }).selectOption('custom');
    await saturday.getByLabel(quantityLabel, { exact: true }).fill('10');
    await saturday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[UNLIMITED_ID]).toBe(10);

    await sunday.getByLabel(settingLabel, { exact: true }).selectOption('custom');
    await sunday.getByLabel(quantityLabel, { exact: true }).fill('20');
    await sunday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${SECOND_EVENT_ID}/availability`)).json()).data[UNLIMITED_ID]).toBe(20);
    expect((await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[UNLIMITED_ID]).toBe(10);

    await page.reload();
    await saturday.getByText('Item limits', { exact: true }).click();
    await sunday.getByText('Item limits', { exact: true }).click();
    await expect(saturday.getByLabel(settingLabel, { exact: true })).toHaveValue('custom');
    await expect(saturday.getByLabel(quantityLabel, { exact: true })).toHaveValue('10');
    await expect(sunday.getByLabel(quantityLabel, { exact: true })).toHaveValue('20');

    await saturday.getByLabel(quantityLabel, { exact: true }).fill('0');
    await saturday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[UNLIMITED_ID]).toBe(0);
    await saturday.getByLabel(settingLabel, { exact: true }).selectOption('unlimited');
    await saturday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[UNLIMITED_ID]).toBeNull();
    await page.reload();
    await saturday.getByText('Item limits', { exact: true }).click();
    await expect(saturday.getByLabel(settingLabel, { exact: true })).toHaveValue('unlimited');

    const porkSetting = saturday.getByLabel(`Limit setting for ${soldOutName}`, { exact: true });
    await porkSetting.selectOption('unlimited');
    await saturday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[SOLD_OUT_ID]).toBeNull();
    await porkSetting.selectOption('default');
    await saturday.getByRole('button', { name: 'Save item limits', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`/api/events/${EVENT_ID}/availability`)).json()).data[SOLD_OUT_ID]).toBe(0);
  } finally {
    await request.post('http://127.0.0.1:4411/rest/v1/rpc/set_event_item_limits', { data: {
      p_event_id: EVENT_ID, p_limits: [UNLIMITED_ID, SOLD_OUT_ID].map((item_id) => ({ item_id, mode: 'default', quantity_limit: null })),
    } });
    await request.post('http://127.0.0.1:4411/rest/v1/rpc/set_event_item_limits', { data: {
      p_event_id: SECOND_EVENT_ID, p_limits: [{ item_id: UNLIMITED_ID, mode: 'default', quantity_limit: null }],
    } });
  }
});

for (const locale of ['en', 'zh-Hant', 'zh-Hans']) {
  test(`window item limits are readable and usable on mobile in ${locale}`, async ({ page, context }, testInfo) => {
    await signInAsAdmin(context);
    await context.addCookies([{ name: 'lang', value: locale, url: base }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/admin/events');
    const labels = locale === 'en' ? {
      summary: 'Item limits', setting: `Limit setting for ${soldOutName}`,
      quantity: `Quantity limit for ${soldOutName}`, save: 'Save item limits',
    } : locale === 'zh-Hant' ? {
      summary: '餐點數量上限', setting: `${soldOutName} 的上限設定`,
      quantity: `${soldOutName} 的數量上限`, save: '儲存餐點上限',
    } : {
      summary: '餐点数量上限', setting: `${soldOutName} 的上限设置`,
      quantity: `${soldOutName} 的数量上限`, save: '保存餐点上限',
    };
    const card = eventCard(page, 'Saturday pickup');
    await card.getByText(labels.summary, { exact: true }).click();
    const setting = card.getByLabel(labels.setting, { exact: true });
    await expect(setting).toHaveValue('default');
    await setting.selectOption('custom');
    const quantity = card.getByLabel(labels.quantity, { exact: true });
    await expect(quantity).toBeEnabled();
    await quantity.fill('10');
    await expect(quantity).toHaveValue('10');
    await expect(card.getByRole('button', { name: labels.save, exact: true })).toBeEnabled();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await setting.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`window-limits-${locale}.png`) });
  });
}

test('no unexpected write reached the fixture server', async ({ request }) => {
  const response = await request.get('http://127.0.0.1:4411/fixture/rejected-writes');
  expect(await response.json()).toEqual([]);
});
