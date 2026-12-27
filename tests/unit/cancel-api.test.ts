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
import { OrderStatusConflictError } from '@/lib/orders/cancel';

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
  customer_email: '',
  total_cents: 2500,
  event_id: 'event-1',
  cancel_requested_at: null,
  cancelled_at: null,
  order_items: [],
  event: {
    id: 'event-1',
    name: 'Test Event',
    status: 'OPEN' as const,
    pickup_start: new Date().toISOString(),
    pickup_end: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    pickup_location: 'Test Kitchen',
  },
};

const baseSummary = {
  orderId: baseOrder.id,
  eventId: baseOrder.event_id,
  customerName: 'Test',
  pickupWindow: '10:00 AM - 11:00 AM',
  pickupLocation: baseOrder.event.pickup_location,
  totalCents: baseOrder.total_cents,
  items: [],
};

const createVerifyDeps = (overrides: Partial<VerifyDeps> = {}): VerifyDeps => ({
  loadOrderForCancel: async () => baseOrder,
  isCancellableStatus: () => true,
  isEventCancellable: () => true,
  doesPickupCodeMatch: () => true,
  buildCancelSummary: () => baseSummary,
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
