import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Database } from '@/lib/supabase/types';

const shouldRun = process.env.PLAYWRIGHT_E2E === 'true';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const canSeed = Boolean(supabaseUrl && serviceKey);

type SeedConfig = {
  status?: Database['public']['Tables']['orders']['Row']['status'];
  eventStatus?: Database['public']['Tables']['order_events']['Row']['status'];
};

type SeedRecord = {
  eventId: string;
  orderId: string;
  orderItemId: string;
  cancelToken: string;
  pickupCode: string;
};

const supabase = canSeed
  ? createClient<Database>(supabaseUrl as string, serviceKey as string)
  : null;

const getSeedClient = () => {
  if (!supabase) {
    throw new Error('Supabase client unavailable for seeding.');
  }
  // Service-role E2E setup writes test records directly; the generated Supabase
  // client types can narrow these insert/select helpers to never in tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as any;
};

const seedOrder = async ({
  status = 'PENDING',
  eventStatus = 'OPEN',
}: SeedConfig = {}): Promise<SeedRecord> => {
  const db = getSeedClient();

  const eventId = randomUUID();
  const orderId = randomUUID();
  const orderItemId = randomUUID();
  const cancelToken = randomUUID();
  const pickupCode = String(Math.floor(Math.random() * 900 + 100));
  const now = new Date();
  const pickupStart = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const pickupEnd = new Date(now.getTime() + 75 * 60 * 1000).toISOString();

  const { error: eventError } = await db.from('order_events').insert({
    id: eventId,
    name: 'Playwright Cancel Flow',
    start_at: pickupStart,
    end_at: pickupEnd,
    pickup_start: pickupStart,
    pickup_end: pickupEnd,
    pickup_location: 'Front counter',
    status: eventStatus,
  });
  if (eventError) {
    throw new Error(`Failed to seed event: ${eventError.message}`);
  }

  const { error: orderError } = await db.from('orders').insert({
    id: orderId,
    event_id: eventId,
    customer_name: 'Playwright Tester',
    customer_email: 'playwright@example.com',
    customer_phone: null,
    notes: null,
    status,
    subtotal_cents: 1200,
    tax_cents: 100,
    fee_cents: 0,
    total_cents: 1300,
    pickup_eta: null,
    pickup_code: pickupCode,
    cancel_token: cancelToken,
    cancel_requested_at: null,
    cancelled_at: null,
  });
  if (orderError) {
    await db.from('order_events').delete().eq('id', eventId);
    throw new Error(`Failed to seed order: ${orderError.message}`);
  }

  const { error: lineError } = await db.from('order_items').insert({
    id: orderItemId,
    order_id: orderId,
    item_id: null,
    qty: 1,
    unit_price_cents: 1300,
    item_name_snapshot: 'Matcha Latte',
  });
  if (lineError) {
    await db.from('order_items').delete().eq('id', orderItemId);
    await db.from('orders').delete().eq('id', orderId);
    await db.from('order_events').delete().eq('id', eventId);
    throw new Error(`Failed to seed order line: ${lineError.message}`);
  }

  return { eventId, orderId, orderItemId, cancelToken, pickupCode };
};

const cleanupSeed = async (record: SeedRecord) => {
  if (!supabase) return;
  const db = getSeedClient();
  await db.from('order_item_options').delete().eq('order_item_id', record.orderItemId);
  await db.from('order_items').delete().eq('id', record.orderItemId);
  await db.from('orders').delete().eq('id', record.orderId);
  await db.from('order_events').delete().eq('id', record.eventId);
};

test.describe('Edit or cancel order flow', () => {
  test.skip(!shouldRun, 'Requires PLAYWRIGHT_E2E=true with the dev server running');
  test.skip(!canSeed, 'Requires Supabase service credentials to seed test data');

  test('cancels a pending order with the correct pickup code', async ({ page }) => {
    const seed = await seedOrder({ status: 'PENDING' });
    try {
      await page.goto(`/cancel/${seed.cancelToken}`);
      await expect(page.getByRole('heading', { name: /Enter your pickup code/i })).toBeVisible();
      await page.getByLabel(/Pickup code/i).fill(seed.pickupCode);
      await page.getByRole('button', { name: /Continue/i }).click();

      await expect(page.getByRole('heading', { name: /manage your order/i })).toBeVisible();
      await expect(page.getByText(/Order total/i)).toBeVisible();

      await page.getByRole('button', { name: /Cancel this order/i }).click();
      await expect(page.getByText(/Order cancelled/i)).toBeVisible();

      const { data, error } = await getSeedClient()
        .from('orders')
        .select('status, cancelled_at')
        .eq('id', seed.orderId)
        .single();
      if (error) throw error;
      expect(data?.status).toBe('CANCELLED');
      expect(data?.cancelled_at).not.toBeNull();

      await page.goto(`/cancel/${seed.cancelToken}`);
      await expect(page.getByText(/Already cancelled/i)).toBeVisible();
    } finally {
      await cleanupSeed(seed);
    }
  });

  test('rejects incorrect pickup codes', async ({ page }) => {
    const seed = await seedOrder({ status: 'PENDING' });
    try {
      await page.goto(`/cancel/${seed.cancelToken}`);
      await page.getByLabel(/Pickup code/i).fill('000');
      await page.getByRole('button', { name: /Continue/i }).click();
      await expect(page.getByText(/Incorrect pickup code/i)).toBeVisible();

      const { data, error } = await getSeedClient()
        .from('orders')
        .select('status, cancel_requested_at')
        .eq('id', seed.orderId)
        .single();
      if (error) throw error;
      expect(data?.status).toBe('PENDING');
      expect(data?.cancel_requested_at).toBeNull();
    } finally {
      await cleanupSeed(seed);
    }
  });

  test('allows cancelling preparing orders', async ({ page }) => {
    const seed = await seedOrder({ status: 'PREPARING' });
    try {
      await page.goto(`/cancel/${seed.cancelToken}`);
      await page.getByLabel(/Pickup code/i).fill(seed.pickupCode);
      await page.getByRole('button', { name: /Continue/i }).click();
      await page.getByRole('button', { name: /Cancel this order/i }).click();

      const { data, error } = await getSeedClient()
        .from('orders')
        .select('status')
        .eq('id', seed.orderId)
        .single();
      if (error) throw error;
      expect(data?.status).toBe('CANCELLED');
    } finally {
      await cleanupSeed(seed);
    }
  });

  test('blocks cancelling ready or picked up orders', async ({ page }) => {
    const seed = await seedOrder({ status: 'READY' });
    try {
      await page.goto(`/cancel/${seed.cancelToken}`);
      await expect(page.getByText(/can no longer be cancelled/i)).toBeVisible();
    } finally {
      await cleanupSeed(seed);
    }
  });
});
