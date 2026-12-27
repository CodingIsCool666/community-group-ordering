import { test, expect } from '@playwright/test';

const shouldRun = process.env.PLAYWRIGHT_E2E === 'true';

test.describe('Kitchen dashboard', () => {
  test.skip(!shouldRun, 'Requires PLAYWRIGHT_E2E=true with seeded data and the dev server running');

  test('updates when a new order broadcast is received', async ({ page }) => {
    await page.addInitScript(() => {
      const stub = {
        callbacks: [],
        channel() {
          const channel = {
            on(
              _type: unknown,
              _filter: unknown,
              callback: (payload: unknown) => void,
            ) {
              stub.callbacks.push(callback);
              return channel;
            },
            subscribe() {
              return channel;
            },
            unsubscribe() {
              return true;
            },
          };
          return channel;
        },
        trigger(payload: unknown) {
          stub.callbacks.forEach((cb) => cb(payload));
        },
      } as unknown as { callbacks: Array<(payload: unknown) => void>; channel: () => unknown; trigger: (payload: unknown) => void };
      (window as unknown as { __SUPABASE_TEST_CLIENT__: typeof stub }).__SUPABASE_TEST_CLIENT__ = stub;
    });

    let summaryCall = 0;
    await page.route('**/api/orders/summary**', async (route) => {
      summaryCall += 1;
      if (summaryCall === 1) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              event: { id: 'event-1', name: 'Test Event' },
              orders: [],
              aggregates: { itemCounts: {}, optionCounts: {} },
            },
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              event: { id: 'event-1', name: 'Test Event' },
              orders: [
                {
                  id: 'order-1',
                  customer_name: 'Playwright Tester',
                  status: 'PENDING',
                  created_at: new Date().toISOString(),
                  notes: null,
                  total_cents: 1234,
                  order_items: [
                    {
                      id: 'order-item-1',
                      item_name_snapshot: 'Teriyaki Chicken',
                      qty: 1,
                      unit_price_cents: 1234,
                      order_item_options: [],
                    },
                  ],
                },
              ],
              aggregates: {
                itemCounts: {
                  'order-item-1': { name: 'Teriyaki Chicken', count: 1 },
                },
                optionCounts: {},
              },
            },
          }),
        });
      }
    });

    await page.goto('/kitchen');
    await expect(page.getByText(/Kitchen dashboard/i)).toBeVisible();

    await page.evaluate(() => {
      const stub = (window as unknown as { __SUPABASE_TEST_CLIENT__: { trigger: (payload: unknown) => void } }).__SUPABASE_TEST_CLIENT__;
      stub.trigger({});
    });

    await expect(page.getByText(/Teriyaki Chicken/)).toBeVisible();
  });
});
