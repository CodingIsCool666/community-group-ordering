import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { minimumQuantitySchema } from '@/lib/minimum-quantity-schema';
import { assertMinimumQuantity, getMinimumQuantity, meetsMinimumQuantity, MinimumQuantityError } from '@/lib/minimum-quantity';
import { findQuantityViolation } from '@/lib/cart';
import { getActiveMenu } from '@/lib/menu';
import { translate, SUPPORTED_LOCALES } from '@/lib/i18n';
import { dictionary } from '@/lib/i18n/dictionary';
import { EVENT_ID, ORDER_ID, TOKEN, ITEM_ID, fixtureMenu, startMenuFixtureServer } from '../fixtures/menu-server';

test('optional admin minimum accepts blank or positive whole numbers only', () => {
  for (const value of ['', '  ', undefined, null]) assert.equal(minimumQuantitySchema.parse(value), null);
  for (const value of [1, 4, '4', 24]) assert.equal(minimumQuantitySchema.parse(value), Number(value));
  for (const value of [0, -1, '1.5', 'invalid', true, 2147483648, Infinity]) {
    assert.equal(minimumQuantitySchema.safeParse(value).success, false, String(value));
  }
});

test('legacy and blank minimums preserve single-item ordering', () => {
  for (const item of [{}, { min_quantity: null }, { min_quantity: 1 }]) {
    assert.equal(getMinimumQuantity(item), 1);
    assert.equal(meetsMinimumQuantity(item, 1), true);
  }
});

test('minimum validation handles boundary, large minimum, and invalid quantities', () => {
  const item = { name: 'Buns', min_quantity: 4 };
  for (const quantity of [0, 1, 3, 3.9, NaN, Infinity]) {
    assert.throws(() => assertMinimumQuantity(item, quantity), MinimumQuantityError);
  }
  for (const quantity of [4, 5, 24]) assert.doesNotThrow(() => assertMinimumQuantity(item, quantity));
  assert.equal(meetsMinimumQuantity({ min_quantity: 24 }, 24), true);
});

test('stale carts and separate item selections must each meet their minimum', () => {
  const menu = getActiveMenu(fixtureMenu);
  const line = { itemId: ITEM_ID, lineId: 'one', quantity: 2, selections: [] };
  assert.equal(findQuantityViolation(menu, [line, { ...line, lineId: 'two' }])?.id, ITEM_ID);
  assert.equal(findQuantityViolation(menu, [{ ...line, quantity: 4 }]), null);
});

test('all minimum messages include English and both Chinese translations', () => {
  const keys = ['Minimum quantity (optional)', 'No minimum',
    'Leave blank to allow single items. Applies to each selection, including different options.',
    'Enter a whole-number minimum of 1 or more, or leave it blank.',
    'Minimum {{count}} per selection', 'Order at least {{count}} of this item per selection.',
    '{{item}} requires at least {{minimum}} per selection.', 'Choose {{item}}'];
  for (const key of keys) for (const locale of SUPPORTED_LOCALES) assert.ok(dictionary[key]?.[locale]);
  assert.equal(translate('zh-Hant', keys[6], { item: '包子', minimum: 4 }), '「包子」每種選項組合至少需訂購 4 份。');
});

let fixture: Awaited<ReturnType<typeof startMenuFixtureServer>>;
before(async () => {
  fixture = await startMenuFixtureServer();
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture-service-key';
  process.env.RESEND_API_KEY = '';
});
after(async () => {
  await new Promise<void>((resolve, reject) => fixture.server.close((error) => error ? reject(error) : resolve()));
});

test('create and edit services reject under-minimum orders before writing', async () => {
  const { createOrder } = await import('@/lib/orders-service');
  const { editOrder } = await import('@/lib/orders/edit');
  const input = { event_id: EVENT_ID, customer_name: 'Test User', customer_email: 'test@example.com', share_with_group: false,
    items: [{ item_id: ITEM_ID, qty: 3, selected_option_value_ids: [] }] };
  fixture.writes.length = 0;
  await assert.rejects(() => createOrder(input), MinimumQuantityError);
  await assert.rejects(() => editOrder(ORDER_ID, { ...input, token: TOKEN, pickup_code: '007' }), MinimumQuantityError);
  assert.deepEqual(fixture.writes, []);
});

test('both APIs return translatable minimum errors', async () => {
  const { POST } = await import('@/app/api/orders/route');
  const { createEditHandler } = await import('@/app/api/orders/[id]/route');
  const { editOrder } = await import('@/lib/orders/edit');
  const body = { event_id: EVENT_ID, customer_name: 'Test User', customer_email: 'test@example.com', share_with_group: false,
    items: [{ item_id: ITEM_ID, qty: 1, selected_option_value_ids: [] }] };
  const response = await POST(new Request('http://localhost/api/orders', { method: 'POST', body: JSON.stringify(body) }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).errorParams.minimum, 4);
  const handler = createEditHandler({ editOrder, checkRateLimit: () => ({ ok: true }), getClientIp: () => 'fixture' });
  const result = await handler(new Request(`http://localhost/api/orders/${ORDER_ID}`, { method: 'PUT',
    body: JSON.stringify({ ...body, token: TOKEN, pickup_code: '007' }) }), { params: Promise.resolve({ id: ORDER_ID }) });
  assert.equal(result.status, 400);
  assert.deepEqual((await result.json()).errorParams, { item: '鮮肉包 Pork buns', minimum: 4 });
});

test('valid minimum and legacy single-item orders reach the write boundary', async () => {
  const { createOrder } = await import('@/lib/orders-service');
  const { editOrder } = await import('@/lib/orders/edit');
  for (const [itemId, quantity] of [[ITEM_ID, 4], [ITEM_ID, 5], [fixtureMenu[0].menu_items[1].id, 1]] as const) {
    const input = { event_id: EVENT_ID, customer_name: 'Test User', customer_email: 'test@example.com', share_with_group: false,
      items: [{ item_id: itemId, qty: quantity, selected_option_value_ids: [] }] };
    fixture.writes.length = 0;
    await assert.rejects(() => createOrder(input), /TEST_WRITE_BOUNDARY/);
    assert.deepEqual(fixture.writes, ['POST /rest/v1/orders']);
    fixture.writes.length = 0;
    await assert.rejects(() => editOrder(ORDER_ID, { ...input, token: TOKEN, pickup_code: '007' }), /Unable to save your changes/);
    assert.deepEqual(fixture.writes, ['POST /rest/v1/rpc/replace_order_contents']);
  }
});
