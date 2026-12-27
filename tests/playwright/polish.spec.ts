import { test, expect, type Locator, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { createTranslator, type Locale } from '../../src/lib/i18n';
import { EVENT_ID } from '../fixtures/inventory-server';

const base = 'http://127.0.0.1:4410';
test.skip(({ baseURL }) => baseURL !== base, 'Run with playwright.inventory.config.ts (local fixture only).');

async function openHome(page: Page, width: number, locale: Locale) {
  await page.setViewportSize({ width, height: 844 });
  await page.context().addCookies([{ name: 'lang', value: locale, url: base }]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
}

async function expectUsable(control: Locator) {
  await expect(control).toBeVisible();
  const bounds = await control.boundingBox();
  expect.soft(bounds!.height).toBeGreaterThanOrEqual(44);
  expect.soft(bounds!.width).toBeGreaterThanOrEqual(44);
}

async function expectFits(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('Grammarly attributes on the body do not trigger hydration errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type()) && /hydrat/i.test(message.text())) errors.push(message.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const inject = () => {
      if (!document.body) return;
      observer.disconnect();
      document.body.setAttribute('data-new-gr-c-s-check-loaded', '14.1356.0');
      document.body.setAttribute('data-gr-ext-installed', '');
    };
    const observer = new MutationObserver(inject);
    observer.observe(document, { childList: true, subtree: true });
    inject();
  });
  await openHome(page, 390, 'zh-Hant');
  await expect(page.locator('body')).toHaveAttribute('data-gr-ext-installed', '');
  const toggle = page.locator('header button[aria-expanded]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(errors).toEqual([]);
});

test('compact headings and bilingual dish names have room to wrap', async ({ page }) => {
  for (const locale of ['en', 'zh-Hant', 'zh-Hans'] as const) {
    await openHome(page, 320, locale);
    await page.evaluate(() => document.fonts.ready);
    const name = page.locator('header a[href="/"] span');
    await expect(name).toBeVisible();
    expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().height <= 44)).toBe(true);
    const lookup = page.locator('main a[href="/order-search"]');
    expect((await lookup.boundingBox())!.height).toBeLessThan(56);
    await page.goto(`/menu?event=${EVENT_ID}`);
    const dish = page.locator('.menu-dish-card:enabled').first();
    const title = dish.locator('[data-dish-name]');
    await expect(title).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await title.evaluate(el => {
      const style = getComputedStyle(el);
      return parseFloat(style.lineHeight) / parseFloat(style.fontSize);
    })).toBeGreaterThanOrEqual(1.4);
    const text = (await title.boundingBox())!;
    const icon = (await dish.locator('.menu-add-icon').boundingBox())!;
    expect(icon.y).toBeGreaterThan(text.y + text.height);
    await expectFits(page);
  }
});

test('short categories keep the selected link active when several fit at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/menu?event=${EVENT_ID}`);
  const links = page.locator('.menu-category-chip');
  for (const index of [1, 2, 1, 0]) {
    const link = links.nth(index);
    await link.click();
    await expect(page.locator('.menu-section').nth(index)).toBeInViewport();
    await expect(link).toHaveAttribute('aria-current', 'location');
  }
});

test('a failed dish photo falls back to the illustration without hiding the sold-out label', async ({ page }) => {
  await page.context().addCookies([{ name: 'lang', value: 'en', url: base }]);
  await page.route('**/_next/image?**', route => route.abort());
  await page.goto(`/menu?event=${EVENT_ID}`);
  const dish = page.locator('.menu-dish-card').first();
  await expect(dish.getByText('Sold out', { exact: true })).toBeVisible();
  await expect(dish.locator('img')).toHaveCount(0);
  await expect(dish.locator('[aria-hidden="true"]')).toHaveCSS('background-image', /dish-illustrations\.webp/);
  await expect(dish).toBeDisabled();
});

test('floating actions leave the footer link usable on the menu and checkout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.context().addCookies([{ name: 'lang', value: 'en', url: base }]);
  await page.goto(`/menu?event=${EVENT_ID}`);
  await page.locator('.menu-dish-card:enabled').first().click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  const lookup = page.locator('footer a[href="/order-search"]');
  const cart = page.getByRole('button', { name: /View cart/ });
  await expect(cart).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await lookup.click({ trial: true, timeout: 3000 });
  await cart.click();
  await page.getByRole('button', { name: 'Go to checkout' }).click();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
  await expect(page.locator('main h1')).toBeInViewport();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await lookup.click({ trial: true, timeout: 3000 });
});

test('staff navigation marks the active page and fits on compact phones', async ({ context, page }) => {
  const token = createHash('sha256').update('inventory-fixture-passcode').update('fixture-service-key').digest('hex');
  await context.addCookies([
    { name: 'admin_session', value: token, url: base },
    { name: 'lang', value: 'en', url: base },
  ]);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/admin', '/admin/menu', '/admin/events', '/kitchen']) {
    await page.goto(path);
    await expect(page.locator('nav a[aria-current="page"]')).toHaveAttribute('href', path);
    await expectFits(page);
  }
});

test('mobile navigation is keyboard accessible only when expanded', async ({ page }) => {
  await openHome(page, 375, 'en');
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  const events = page.locator('header').getByRole('link', { name: 'Events', exact: true });
  await menu.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('header nav a:focus')).toHaveCount(0);
  await expect(events).toHaveCount(0);
  await menu.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await events.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeFocused();
  await expect(events).toHaveCount(0);
});

for (const [width, locale] of [[320, 'en'], [375, 'zh-Hant'], [768, 'zh-Hans'], [1440, 'en']] as const) {
  test(`pickup selection fits at ${width}px in ${locale}`, async ({ page }) => {
    await openHome(page, width, locale);
    const t = createTranslator(locale);
    const header = page.locator('header');
    const order = page.locator(`a[href="/menu?event=${EVENT_ID}"]`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(header.getByRole('link', { name: t('Home'), exact: true })).toBeVisible();
    await expectUsable(header.getByRole('combobox', { name: t('Language selector') }));
    await expectUsable(order);
    await expectFits(page);
    const toggle = header.getByRole('button', { name: t('Menu'), exact: true });
    if (await toggle.isVisible()) {
      await expectUsable(toggle);
      await toggle.click();
    }
    await header.getByRole('link', { name: t('Events'), exact: true }).click();
    await expect(page).toHaveURL('/events');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectUsable(order);
    await expectFits(page);
    await order.click();
    await expect(page).toHaveURL(`/menu?event=${EVENT_ID}`);
    await expect(page.getByRole('navigation', { name: t('Categories') })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expectFits(page);
  });
}
