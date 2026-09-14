import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createVerifyHandler,
  processVerifyRequest,
} from '@/app/api/cancel/verify/route';
import {
  createConfirmHandler,
  processConfirmRequest,
} from '@/app/api/cancel/confirm/route';
import {
  buildVerifiedOrderEditDetails,
  OrderStatusConflictError,
  type OrderForCancel,
} from '@/lib/orders/cancel';

const TEST_TOKEN = '00000000-0000-0000-0000-000000000123';

const makeInvalidRequest = () =>
  ({
    json: async () => {
      throw new Error('invalid json');
    },
    headers: new Headers(),
  }) as unknown as Request;

type VerifyDeps = NonNullable<Parameters<typeof createVerifyHandler>[0]>;
type ConfirmDeps = NonNullable<Parameters<typeof createConfirmHandler>[0]>;

const baseOrder = {
  id: 'order-1',
  status: 'PENDING' as const,
  pickup_code: '123',
  customer_name: 'Test User',
  customer_email: 'test@example.com',
  customer_phone: null,
  notes: null,
  share_with_group: true,
  total_cents: 2500,
  event_id: 'event-1',
  cancel_requested_at: null,
  cancelled_at: null,
  order_items: [],
  event: {
    id: 'event-1',
    status: 'OPEN' as const,
    pickup_start: new Date().toISOString(),
    pickup_end: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    pickup_location: 'Test Kitchen',
    name: 'Test Event',
  },
} satisfies OrderForCancel;

const baseSummary = {
  orderId: baseOrder.id,
  eventId: baseOrder.event_id,
  customerName: 'Test',
  pickupWindow: '10:00 AM - 11:00 AM',
  pickupLocation: baseOrder.event.pickup_location,
  totalCents: baseOrder.total_cents,
  items: [],
};

const baseEditDetails = {
  orderId: baseOrder.id,
  eventId: baseOrder.event_id,
  customerName: baseOrder.customer_name,
  customerEmail: baseOrder.customer_email,
  customerPhone: '',
  notes: '',
  shareWithGroup: true,
  items: [],
};

const createVerifyDeps = (overrides: Partial<VerifyDeps> = {}): VerifyDeps => ({
  loadOrderForCancel: async () => baseOrder,
  isCancellableStatus: () => true,
  isEventCancellable: () => true,
  doesPickupCodeMatch: () => true,
  buildCancelSummary: () => baseSummary,
  buildVerifiedOrderEditDetails: () => baseEditDetails,
  checkRateLimit: () => ({ ok: true }),
  getClientIp: () => 'test-ip',
  ...overrides,
});

const createConfirmDeps = (overrides: Partial<ConfirmDeps> = {}): ConfirmDeps => ({
  loadOrderForCancel: async () => baseOrder,
  doesPickupCodeMatch: () => true,
  isEventCancellable: () => true,
  isCancellableStatus: () => true,
  finalizeOrderCancellation: async () => ({
    eventId: baseOrder.event_id,
    cancelRequestedAt: new Date().toISOString(),
    cancelledAt: new Date().toISOString(),
  }),
  broadcastKitchenEvent: async () => {},
  buildCancelSummary: () => baseSummary,
  sendOrderCancellationEmail: async () => {},
  checkRateLimit: () => ({ ok: true }),
  getClientIp: () => 'test-ip',
  ...overrides,
});

test('verify handler rejects invalid JSON', async () => {
  const handler = createVerifyHandler(createVerifyDeps());
  const response = await handler(makeInvalidRequest());
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.error, 'Invalid request.');
});

test('verify handler rejects missing order', async () => {
  const result = await processVerifyRequest(
    createVerifyDeps({
      loadOrderForCancel: async () => null,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('verify handler rejects non-cancellable status', async () => {
  const result = await processVerifyRequest(
    createVerifyDeps({
      isCancellableStatus: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('verify handler rejects closed events', async () => {
  const result = await processVerifyRequest(
    createVerifyDeps({
      isEventCancellable: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('verify handler rejects incorrect pickup code', async () => {
  const result = await processVerifyRequest(
    createVerifyDeps({
      doesPickupCodeMatch: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '999' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Incorrect pickup code.');
});

test('verify handler returns summary on success', async () => {
  const result = await processVerifyRequest(createVerifyDeps(), {
    token: TEST_TOKEN,
    pickupCode: '123',
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.data, baseSummary);
  assert.deepEqual(result.body.edit, baseEditDetails);
});

test('verified edit details restore modifiers and per-item notes', () => {
  const details = buildVerifiedOrderEditDetails({
    ...baseOrder,
    customer_phone: '555-0100',
    notes: 'Meet in lobby',
    order_items: [
      {
        id: 'line-1',
        item_id: '00000000-0000-0000-0000-000000000444',
        qty: 2,
        unit_price_cents: 1250,
        item_name_snapshot: 'Noodles',
        order_item_options: [
          {
            id: 'option-1',
            option_value_id: '00000000-0000-0000-0000-000000000555',
            label_snapshot: 'Spice: Hot',
          },
          {
            id: 'note-1',
            option_value_id: null,
            label_snapshot: 'Order Note: No cilantro',
          },
        ],
      },
    ],
  });

  assert.equal(details.customerPhone, '555-0100');
  assert.equal(details.notes, 'Meet in lobby');
  assert.deepEqual(details.items, [
    {
      itemId: '00000000-0000-0000-0000-000000000444',
      quantity: 2,
      selectedOptionValueIds: ['00000000-0000-0000-0000-000000000555'],
      note: 'No cilantro',
    },
  ]);
});

test('confirm handler rejects invalid JSON', async () => {
  const handler = createConfirmHandler(createConfirmDeps());
  const response = await handler(makeInvalidRequest());
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.error, 'Invalid request.');
});

test('confirm handler rejects missing order', async () => {
  const result = await processConfirmRequest(
    createConfirmDeps({
      loadOrderForCancel: async () => null,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('confirm handler rejects incorrect pickup code', async () => {
  const result = await processConfirmRequest(
    createConfirmDeps({
      doesPickupCodeMatch: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '999' },
  );
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'Incorrect pickup code.');
});

test('confirm handler handles already cancelled orders', async () => {
  const result = await processConfirmRequest(
    createConfirmDeps({
      loadOrderForCancel: async () => ({ ...baseOrder, status: 'CANCELLED' }),
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.alreadyCancelled, true);
});

test('confirm handler rejects closed events', async () => {
  const result = await processConfirmRequest(
    createConfirmDeps({
      isEventCancellable: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 409);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('confirm handler rejects non-cancellable status', async () => {
  const result = await processConfirmRequest(
    createConfirmDeps({
      isCancellableStatus: () => false,
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 409);
  assert.equal(result.body.error, 'Order not cancellable.');
});

test('confirm handler returns ok and broadcasts on success', async () => {
  let broadcastCalled = false;
  const result = await processConfirmRequest(
    createConfirmDeps({
      broadcastKitchenEvent: async () => {
        broadcastCalled = true;
      },
    }),
    { token: TEST_TOKEN, pickupCode: '123' },
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(broadcastCalled, true);
});

test('confirm handler surfaces conflict errors', async () => {
  await assert.rejects(
    () =>
      processConfirmRequest(
        createConfirmDeps({
          finalizeOrderCancellation: async () => {
            throw new OrderStatusConflictError();
          },
        }),
        { token: TEST_TOKEN, pickupCode: '123' },
      ),
    OrderStatusConflictError,
  );
});
