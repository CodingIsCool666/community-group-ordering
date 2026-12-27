import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { startLocalPostgres } from './local-postgres.mjs';

test('event inventory migration on actual PostgreSQL', { timeout: 120_000 }, async (t) => {
  const database = await startLocalPostgres();
  t.after(() => database.stop());
  const { client } = database;

  const contract = await client.query("select to_regprocedure('public.create_order_with_inventory(jsonb,jsonb,jsonb,boolean)') is not null as installed");
  assert.equal(contract.rows[0].installed, true, '0011 must install the transactional checkout RPC');

  async function event(status = 'OPEN') {
    const id = randomUUID();
    await client.query(`insert into order_events (id,name,status,start_at,end_at,pickup_start,pickup_end)
      values ($1,'Inventory test',$2,now()-interval '1 day',now()+interval '1 day',now()+interval '2 days',now()+interval '3 days')`, [id, status]);
    return id;
  }
  async function item(limit) {
    const id = randomUUID();
    await client.query('insert into menu_items (id,name,price_cents,event_quantity_limit) values ($1,$2,100,$3)', [id, `Dumplings ${id}`, limit]);
    return id;
  }
  function payload(eventId, lines, overrides = {}) {
    const orderId = randomUUID();
    return {
      order: { id: orderId, event_id: eventId, customer_name: `Inventory Test ${orderId}`,
        customer_email: `${orderId}@example.test`, customer_phone: '', notes: '',
        subtotal_cents: lines.reduce((sum, line) => sum + line.qty * 100, 0), fee_cents: 0,
        total_cents: lines.reduce((sum, line) => sum + line.qty * 100, 0), cancel_token: randomUUID(), ...overrides },
      items: lines.map(({ itemId, qty }) => ({ id: randomUUID(), item_id: itemId, qty, unit_price_cents: 100, item_name_snapshot: 'Dumplings' })),
      options: [],
    };
  }
  async function create(data, connection = client, allowDuplicate = false) {
    const result = await connection.query('select create_order_with_inventory($1::jsonb,$2::jsonb,$3::jsonb,$4) as result',
      [JSON.stringify(data.order), JSON.stringify(data.items), JSON.stringify(data.options), allowDuplicate]);
    assert.equal(result.rows[0].result.order_id, data.order.id);
    assert.ok(result.rows[0].result.pickup_code);
    return data.order.id;
  }
  async function update(orderId, status = null, paid = null) {
    const result = await client.query('select update_order_with_inventory($1,$2,$3) as result', [orderId, status, paid]);
    assert.ok(result.rows[0].result.event_id);
  }
  async function remaining(eventId, itemId) {
    const result = await client.query('select available_quantity from event_item_availability($1) where item_id=$2', [eventId, itemId]);
    assert.equal(result.rowCount, 1);
    return result.rows[0].available_quantity;
  }
  async function setLimits(eventId, limits, connection = client) {
    await connection.query('select set_event_item_limits($1,$2::jsonb)', [eventId, JSON.stringify(limits)]);
  }
  function customLimit(itemId, quantityLimit) {
    return { item_id: itemId, mode: 'custom', quantity_limit: quantityLimit };
  }
  async function quantityError(operation, itemId) {
    await assert.rejects(operation, (error) => error.code === 'P0001' && error.message === 'ITEM_QUANTITY_UNAVAILABLE' && error.detail === itemId);
  }
  async function assertNoOrder(data) {
    const result = await client.query(`select
      (select count(*)::int from orders where id=$1) as orders,
      (select count(*)::int from order_items where order_id=$1) as items,
      (select count(*)::int from order_item_options where order_item_id=any($2::uuid[])) as options`,
    [data.order.id, data.items.map((line) => line.id)]);
    assert.deepEqual(result.rows[0], { orders: 0, items: 0, options: 0 });
  }

  await t.test('18 sold + 3 fails atomically; + 2 fills a limit of 20', async () => {
    const eventId = await event();
    const itemId = await item(20);
    await create(payload(eventId, [{ itemId, qty: 18 }]));
    assert.equal(await remaining(eventId, itemId), 2);
    const rejected = payload(eventId, [{ itemId, qty: 3 }]);
    await quantityError(() => create(rejected), itemId);
    await assertNoOrder(rejected);
    await create(payload(eventId, [{ itemId, qty: 2 }]));
    assert.equal(await remaining(eventId, itemId), 0);
  });

  await t.test('option variants share one item limit and count units, not orders', async () => {
    const eventId = await event();
    const itemId = await item(20);
    const variantOrder = payload(eventId, [{ itemId, qty: 8 }, { itemId, qty: 10 }]);
    variantOrder.options = variantOrder.items.map((line, i) => ({ id: randomUUID(), order_item_id: line.id, option_value_id: null, label_snapshot: `Variant ${i}`, price_delta_cents: 0 }));
    await create(variantOrder);
    assert.equal(await remaining(eventId, itemId), 2);
    await quantityError(() => create(payload(eventId, [{ itemId, qty: 2 }, { itemId, qty: 1 }])), itemId);
  });

  await t.test('each event has an independent 20-unit allowance', async () => {
    const first = await event();
    const second = await event();
    const itemId = await item(20);
    await create(payload(first, [{ itemId, qty: 20 }]));
    assert.equal(await remaining(second, itemId), 20);
    await create(payload(second, [{ itemId, qty: 20 }]));
    assert.equal(await remaining(first, itemId), 0);
    assert.equal(await remaining(second, itemId), 0);
  });

  await t.test('null is unlimited and zero starts sold out', async () => {
    const eventId = await event();
    const unlimited = await item(null);
    const soldOut = await item(0);
    await create(payload(eventId, [{ itemId: unlimited, qty: 50 }]));
    assert.equal(await remaining(eventId, unlimited), null);
    assert.equal(await remaining(eventId, soldOut), 0);
    await quantityError(() => create(payload(eventId, [{ itemId: soldOut, qty: 1 }])), soldOut);
  });

  await t.test('paid and picked-up orders consume capacity; cancellation releases it', async () => {
    const eventId = await event();
    const itemId = await item(4);
    const paid = await create(payload(eventId, [{ itemId, qty: 2 }]));
    await update(paid, 'PAID', true);
    const pickedUp = await create(payload(eventId, [{ itemId, qty: 2 }]));
    await update(pickedUp, 'PICKED_UP');
    assert.equal(await remaining(eventId, itemId), 0);
    await update(paid, 'CANCELLED');
    assert.equal(await remaining(eventId, itemId), 2);
    const result = await client.query('select cancelled_at from orders where id=$1', [paid]);
    assert.ok(result.rows[0].cancelled_at);
  });

  await t.test('a cancellation request alone does not release capacity', async () => {
    const eventId = await event();
    const itemId = await item(1);
    const orderId = await create(payload(eventId, [{ itemId, qty: 1 }]));
    await client.query('update orders set cancel_requested_at=now() where id=$1', [orderId]);
    assert.equal(await remaining(eventId, itemId), 0);
  });

  await t.test('reopening checks capacity and clears cancellation timestamps only on success', async () => {
    const eventId = await event();
    const itemId = await item(1);
    const cancelled = await create(payload(eventId, [{ itemId, qty: 1 }]));
    await client.query('update orders set cancel_requested_at=now() where id=$1', [cancelled]);
    await update(cancelled, 'CANCELLED');
    const replacement = await create(payload(eventId, [{ itemId, qty: 1 }]));
    await quantityError(() => update(cancelled, 'PENDING'), itemId);
    const unchanged = await client.query('select status,cancelled_at,cancel_requested_at from orders where id=$1', [cancelled]);
    assert.equal(unchanged.rows[0].status, 'CANCELLED');
    assert.ok(unchanged.rows[0].cancelled_at);
    assert.ok(unchanged.rows[0].cancel_requested_at);
    await update(replacement, 'CANCELLED');
    await update(cancelled, 'PENDING');
    const reopened = await client.query('select status,cancelled_at,cancel_requested_at from orders where id=$1', [cancelled]);
    assert.deepEqual(reopened.rows[0], { status: 'PENDING', cancelled_at: null, cancel_requested_at: null });
    assert.equal(await remaining(eventId, itemId), 0);
  });

  await t.test('simultaneous checkout connections compete for the final unit without orphan rows', async () => {
    const eventId = await event();
    const itemId = await item(1);
    const candidates = [payload(eventId, [{ itemId, qty: 1 }]), payload(eventId, [{ itemId, qty: 1 }])];
    const connections = await Promise.all([database.connect(), database.connect()]);
    // Hold the event lock until both independently connected checkouts have queued.
    await client.query('begin');
    await client.query('select id from order_events where id=$1 for update', [eventId]);
    const started = candidates.map((data, index) => create(data, connections[index]));
    const resultsPromise = Promise.allSettled(started);
    await client.query('select pg_sleep(0.15)');
    await client.query('commit');
    const results = await resultsPromise;
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    const failedIndex = results.findIndex((result) => result.status === 'rejected');
    assert.equal(results[failedIndex].reason.message, 'ITEM_QUANTITY_UNAVAILABLE');
    await assertNoOrder(candidates[failedIndex]);
    assert.equal(await remaining(eventId, itemId), 0);
    const counts = await client.query('select count(*)::int as count from orders where event_id=$1', [eventId]);
    assert.equal(counts.rows[0].count, 1);
  });

  await t.test('failure inserting an option rolls back the order, items, and inventory', async () => {
    const eventId = await event();
    const itemId = await item(1);
    const order = payload(eventId, [{ itemId, qty: 1 }]);
    order.options = [{ id: randomUUID(), order_item_id: order.items[0].id, option_value_id: randomUUID(), label_snapshot: 'Missing option', price_delta_cents: 0 }];
    await assert.rejects(() => create(order));
    await assertNoOrder(order);
    assert.equal(await remaining(eventId, itemId), 1);
  });

  await t.test('duplicate protection can be explicitly bypassed but inventory cannot', async () => {
    const eventId = await event();
    const itemId = await item(2);
    const customer = { customer_email: 'duplicate@example.test', customer_name: 'Same Customer' };
    await create(payload(eventId, [{ itemId, qty: 1 }], customer));
    const duplicate = payload(eventId, [{ itemId, qty: 1 }], customer);
    await assert.rejects(() => create(duplicate), (error) => error.message === 'DUPLICATE_ORDER');
    await assertNoOrder(duplicate);
    await create(duplicate, client, true);
    await quantityError(() => create(payload(eventId, [{ itemId, qty: 1 }], customer), client, true), itemId);
  });

  await t.test('closed and missing events reject checkout', async () => {
    const itemId = await item(null);
    for (const eventId of [await event('CLOSED'), randomUUID()]) {
      const order = payload(eventId, [{ itemId, qty: 1 }]);
      await assert.rejects(() => create(order), (error) => error.code === 'P0001' && error.message === 'EVENT_UNAVAILABLE');
      await assertNoOrder(order);
    }
  });

  await t.test('reducing a limit below previous sales clamps availability to zero', async () => {
    const eventId = await event();
    const itemId = await item(5);
    await create(payload(eventId, [{ itemId, qty: 5 }]));
    await client.query('update menu_items set event_quantity_limit=2 where id=$1', [itemId]);
    assert.equal(await remaining(eventId, itemId), 0);
    await quantityError(() => create(payload(eventId, [{ itemId, qty: 1 }])), itemId);
  });

  await t.test('negative caps and invalid quantities are rejected', async () => {
    await assert.rejects(() => item(-1), (error) => error.code === '23514');
    const eventId = await event();
    const itemId = await item(20);
    for (const qty of [0, -1, 1.5]) {
      const order = payload(eventId, [{ itemId, qty }]);
      await assert.rejects(() => create(order));
      await assertNoOrder(order);
    }
  });

  await t.test('concurrent windows can have different 10 and 20-unit limits for the same item', async () => {
    const first = await event();
    const second = await event();
    const itemId = await item(5);
    await setLimits(first, [customLimit(itemId, 10)]);
    await setLimits(second, [customLimit(itemId, 20)]);
    assert.equal(await remaining(first, itemId), 10);
    assert.equal(await remaining(second, itemId), 20);
    const connections = await Promise.all([database.connect(), database.connect()]);
    await Promise.all([
      create(payload(first, [{ itemId, qty: 10 }]), connections[0]),
      create(payload(second, [{ itemId, qty: 20 }]), connections[1]),
    ]);
    assert.equal(await remaining(first, itemId), 0);
    assert.equal(await remaining(second, itemId), 0);
    await quantityError(() => create(payload(first, [{ itemId, qty: 1 }])), itemId);
    await quantityError(() => create(payload(second, [{ itemId, qty: 1 }])), itemId);
  });

  await t.test('an unlimited override differs from inheriting the menu default', async () => {
    const inherited = await event();
    const unlimited = await event();
    const customized = await event();
    const itemId = await item(3);
    await setLimits(unlimited, [{ item_id: itemId, mode: 'unlimited', quantity_limit: null }]);
    await setLimits(customized, [customLimit(itemId, 1)]);
    await client.query('update menu_items set event_quantity_limit=5 where id=$1', [itemId]);
    assert.equal(await remaining(inherited, itemId), 5);
    assert.equal(await remaining(unlimited, itemId), null);
    assert.equal(await remaining(customized, itemId), 1);
    await create(payload(unlimited, [{ itemId, qty: 20 }]));
    await setLimits(unlimited, [{ item_id: itemId, mode: 'default', quantity_limit: null }]);
    assert.equal(await remaining(unlimited, itemId), 0);
    const removed = await client.query('select count(*)::int as count from order_event_item_limits where event_id=$1', [unlimited]);
    assert.equal(removed.rows[0].count, 0);
    await setLimits(customized, [{ item_id: itemId, mode: 'default' }]);
    assert.equal(await remaining(customized, itemId), 5);
  });

  await t.test('setting a window limit to zero preserves submitted orders and only closes that window', async () => {
    const first = await event();
    const second = await event();
    const itemId = await item(20);
    const submitted = await create(payload(first, [{ itemId, qty: 4 }]));
    await setLimits(first, [customLimit(itemId, 0)]);
    const existing = await client.query('select status,(select sum(qty)::int from order_items where order_id=$1) as quantity from orders where id=$1', [submitted]);
    assert.deepEqual(existing.rows[0], { status: 'PENDING', quantity: 4 });
    assert.equal(await remaining(first, itemId), 0);
    assert.equal(await remaining(second, itemId), 20);
    await quantityError(() => create(payload(first, [{ itemId, qty: 1 }])), itemId);
    await setLimits(first, [customLimit(itemId, 10)]);
    assert.equal(await remaining(first, itemId), 6);
  });

  await t.test('reopening cancelled orders obeys the window override and keeps cancellation on failure', async () => {
    const eventId = await event();
    const itemId = await item(20);
    await setLimits(eventId, [customLimit(itemId, 2)]);
    const orderId = await create(payload(eventId, [{ itemId, qty: 2 }]));
    await update(orderId, 'CANCELLED');
    await setLimits(eventId, [customLimit(itemId, 1)]);
    await quantityError(() => update(orderId, 'PENDING'), itemId);
    const rejected = await client.query('select status,cancelled_at from orders where id=$1', [orderId]);
    assert.equal(rejected.rows[0].status, 'CANCELLED');
    assert.ok(rejected.rows[0].cancelled_at);
    await setLimits(eventId, [{ item_id: itemId, mode: 'unlimited' }]);
    await update(orderId, 'PENDING');
    assert.equal(await remaining(eventId, itemId), null);
  });

  await t.test('window limit batches keep omitted items and reject invalid changes atomically', async () => {
    const eventId = await event();
    const first = await item(20);
    const second = await item(20);
    await setLimits(eventId, [customLimit(first, 2), customLimit(second, 3)]);
    await setLimits(eventId, [customLimit(first, 4)]);
    assert.equal(await remaining(eventId, second), 3);
    await assert.rejects(() => setLimits(eventId, [customLimit(first, 10), customLimit(second, -1)]),
      (error) => error.message === 'INVALID_EVENT_ITEM_LIMITS');
    assert.equal(await remaining(eventId, first), 4);
    assert.equal(await remaining(eventId, second), 3);
    for (const limits of [null, {}, [null], [customLimit(first, null)], [customLimit(first, '2')],
      [customLimit(first, -1)], [customLimit(first, 1.5)], [customLimit(first, 2147483648)],
      [customLimit(first, 1), customLimit(first, 2)], [customLimit(randomUUID(), 1)],
      [{ item_id: first, mode: 'other' }], [{ item_id: first, mode: 'unlimited', quantity_limit: 1 }],
      [{ item_id: 'not-a-uuid', mode: 'default' }]]) {
      await assert.rejects(() => setLimits(eventId, limits), (error) => error.message === 'INVALID_EVENT_ITEM_LIMITS');
    }
    await setLimits(eventId, []);
    assert.equal(await remaining(eventId, first), 4);
    await assert.rejects(() => setLimits(randomUUID(), [customLimit(first, 1)]), (error) => error.message === 'EVENT_UNAVAILABLE');
    await assert.rejects(() => client.query('insert into order_event_item_limits(event_id,item_id,quantity_limit) values($1,$2,-1)', [eventId, randomUUID()]),
      (error) => error.code === '23514');
  });

  await t.test('window cap changes serialize with checkout and the waiting checkout sees the new cap', async () => {
    const eventId = await event();
    const itemId = await item(20);
    const rejected = payload(eventId, [{ itemId, qty: 1 }]);
    const [editor, checkout] = await Promise.all([database.connect(), database.connect()]);
    await editor.query('begin');
    await setLimits(eventId, [customLimit(itemId, 0)], editor);
    let settled = false;
    const attempt = create(rejected, checkout).finally(() => { settled = true; });
    const outcome = Promise.allSettled([attempt]);
    await client.query('select pg_sleep(0.15)');
    assert.equal(settled, false, 'checkout must wait for the cap edit transaction');
    await editor.query('commit');
    const [result] = await outcome;
    assert.equal(result.status, 'rejected');
    assert.equal(result.reason.message, 'ITEM_QUANTITY_UNAVAILABLE');
    await assertNoOrder(rejected);
    assert.equal(await remaining(eventId, itemId), 0);
  });

  await t.test('only service_role can execute inventory functions', async () => {
    const signatures = [
      'public.create_order_with_inventory(jsonb,jsonb,jsonb,boolean)',
      'public.update_order_with_inventory(uuid,text,boolean)',
      'public.event_item_availability(uuid)',
      'public.set_event_item_limits(uuid,jsonb)',
    ];
    for (const signature of signatures) {
      const grants = await client.query(`select has_function_privilege('anon',$1,'execute') as anon,
        has_function_privilege('authenticated',$1,'execute') as authenticated,
        has_function_privilege('service_role',$1,'execute') as service`, [signature]);
      assert.deepEqual(grants.rows[0], { anon: false, authenticated: false, service: true });
    }
    const eventId = await event();
    const itemId = await item(1);
    const tableGrants = await client.query(`select
      has_table_privilege('anon','public.order_event_item_limits','select,insert,update,delete') as anon,
      has_table_privilege('authenticated','public.order_event_item_limits','select,insert,update,delete') as authenticated,
      has_table_privilege('service_role','public.order_event_item_limits','select,insert,update,delete') as service,
      (select relrowsecurity from pg_class where oid='public.order_event_item_limits'::regclass) as rls`);
    assert.deepEqual(tableGrants.rows[0], { anon: false, authenticated: false, service: true, rls: true });
    await client.query('set role service_role');
    try {
      await setLimits(eventId, [customLimit(itemId, 2)]);
      await create(payload(eventId, [{ itemId, qty: 1 }]));
      assert.equal(await remaining(eventId, itemId), 1);
    } finally {
      await client.query('reset role');
    }
    await client.query('set role anon');
    try {
      await assert.rejects(() => client.query('select * from event_item_availability($1)', [eventId]), (error) => error.code === '42501');
      await assert.rejects(() => setLimits(eventId, [customLimit(itemId, 10)]), (error) => error.code === '42501');
      await assert.rejects(() => client.query('select * from order_event_item_limits'), (error) => error.code === '42501');
    } finally {
      await client.query('reset role');
    }
  });
});
