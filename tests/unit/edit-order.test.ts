import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  createEditHandler,
  processEditRequest,
} from '@/app/api/orders/[id]/route';
import { dictionary } from '@/lib/i18n/dictionary';
import {
  OrderEditConflictError,
  type EditOrderInput,
} from '@/lib/orders/edit';
import { isOrderEditSession } from '@/lib/orders/edit-session';

const ORDER_ID = '00000000-0000-4000-8000-000000000111';
const EVENT_ID = '00000000-0000-4000-8000-000000000222';
const TOKEN = '00000000-0000-4000-8000-000000000333';
const ITEM_ID = '00000000-0000-4000-8000-000000000444';

const payload: EditOrderInput = {
  token: TOKEN,
  pickup_code: '007',
  event_id: EVENT_ID,
  customer_name: 'Test User',
  customer_email: 'test@example.com',
  customer_phone: undefined,
  notes: 'Lobby pickup',
  share_with_group: true,
  items: [
    {
      item_id: ITEM_ID,
      qty: 2,
      selected_option_value_ids: [],
      notes: 'No utensils',
    },
  ],
};

type EditDeps = NonNullable<Parameters<typeof createEditHandler>[0]>;

const createDeps = (overrides: Partial<EditDeps> = {}): EditDeps => ({
  editOrder: async () => ({
    orderId: ORDER_ID,
    pickupCode: '007',
    subtotal: 2400,
    fee: 0,
    total: 2400,
  }),
  checkRateLimit: () => ({ ok: true }),
  getClientIp: () => 'test-ip',
  ...overrides,
});

const requestFor = (body: unknown) =>
  new Request(`http://localhost/api/orders/${ORDER_ID}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const context = { params: Promise.resolve({ id: ORDER_ID }) };

test('edit endpoint forwards a validated replacement order', async () => {
  let received: { orderId: string; input: EditOrderInput } | null = null;
  const result = await processEditRequest(
    createDeps({
      editOrder: async (orderId, input) => {
        received = { orderId, input };
        return {
          orderId,
          pickupCode: '007',
          subtotal: 2400,
          fee: 0,
          total: 2400,
        };
      },
    }),
    ORDER_ID,
    payload,
  );

  assert.equal(result.status, 200);
  assert.deepEqual(received, { orderId: ORDER_ID, input: payload });
  assert.equal(result.body.pickupCode, '007');
});

test('edit endpoint rejects malformed and empty orders', async () => {
  const handler = createEditHandler(createDeps());
  const response = await handler(requestFor({ ...payload, items: [] }), context);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'Add at least one item to your order.');
});

test('edit endpoint rate limits repeated attempts', async () => {
  const handler = createEditHandler(
    createDeps({ checkRateLimit: () => ({ ok: false, retryAfterMs: 1500 }) }),
  );
  const response = await handler(requestFor(payload), context);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '2');
});

test('edit endpoint reports a status race as a conflict', async () => {
  const handler = createEditHandler(
    createDeps({
      editOrder: async () => {
        throw new OrderEditConflictError();
      },
    }),
  );
  const response = await handler(requestFor(payload), context);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, 'Order can no longer be changed.');
});

test('edit session shape preserves authorization, customer fields, and cart lines', () => {
  assert.equal(
    isOrderEditSession({
      version: 1,
      orderId: ORDER_ID,
      eventId: EVENT_ID,
      token: TOKEN,
      pickupCode: '007',
      customerName: 'Test User',
      customerEmail: 'test@example.com',
      customerPhone: '',
      notes: '',
      shareWithGroup: true,
      lines: [],
      startedAt: Date.now(),
    }),
    true,
  );
  assert.equal(isOrderEditSession({ version: 1, orderId: ORDER_ID }), false);
});

test('edit and cancel customer language is complete in English and Chinese', () => {
  const keys = [
    'Edit or cancel order',
    'Edit this order',
    'Editing your order',
    'Save changes ({{total}})',
    'Order updated',
    'Your edit session expired. Open the link in your latest email and try again.',
  ];
  for (const key of keys) {
    assert.ok(dictionary[key]?.en, `${key} needs English`);
    assert.ok(dictionary[key]?.['zh-Hant'], `${key} needs Traditional Chinese`);
    assert.ok(dictionary[key]?.['zh-Hans'], `${key} needs Simplified Chinese`);
  }
});

test('emails advertise edit/cancel and updates use an atomic database replacement', () => {
  const root = process.cwd();
  const email = readFileSync(join(root, 'src/lib/email.ts'), 'utf8');
  const migration = readFileSync(
    join(root, 'supabase/migrations/0008_edit_orders.sql'),
    'utf8',
  );

  assert.match(email, /Edit \/ Cancel order · 修改 \/ 取消訂單/);
  assert.match(email, /sendOrderUpdateEmail/);
  assert.match(migration, /for update;/i);
  assert.match(migration, /delete from public\.order_items/i);
  assert.match(migration, /grant execute[\s\S]*service_role/i);
});
