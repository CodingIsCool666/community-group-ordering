import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGroupUpdateMessage,
  buildPublicGroupActivity,
  getActivityPreviewOrders,
  getPopularItemIds,
  getPublicFirstName,
  type GroupActivitySourceOrder,
} from '@/lib/group-activity';

const sourceOrder = (
  overrides: Partial<GroupActivitySourceOrder> & Pick<GroupActivitySourceOrder, 'id'>,
): GroupActivitySourceOrder => ({
  customer_name: 'Alice Chen',
  share_with_group: true,
  status: 'PENDING',
  cancelled_at: null,
  created_at: '2026-09-03T15:00:00.000Z',
  order_items: [
    {
      item_id: 'noodles',
      item_name_snapshot: 'Beef Noodles',
      qty: 1,
    },
  ],
  ...overrides,
});

test('getPublicFirstName keeps only a first or Chinese given name', () => {
  assert.equal(getPublicFirstName('  Alice   Chen  '), 'Alice');
  assert.equal(getPublicFirstName('Jean-Luc Picard'), 'Jean-Luc');
  assert.equal(getPublicFirstName('\u202EAlice Chen'), 'Alice');
  assert.equal(getPublicFirstName('王小明'), '小明');
  assert.equal(getPublicFirstName('林美'), '美');
  assert.equal(getPublicFirstName(''), 'Guest');
});

test('buildPublicGroupActivity counts every valid order but lists only shared orders', () => {
  const activity = buildPublicGroupActivity(
    { id: 'event-1', name: 'Friday Lunch' },
    [
      sourceOrder({
        id: 'shared-order',
        customer_name: 'Alice Chen',
        share_with_group: true,
        order_items: [
          { item_id: 'noodles', item_name_snapshot: 'Beef Noodles', qty: 2 },
        ],
      }),
      sourceOrder({
        id: 'private-order',
        customer_name: 'Bob Lee',
        share_with_group: false,
        status: 'READY',
        order_items: [
          { item_id: 'rice', item_name_snapshot: 'Chicken Rice', qty: 3 },
        ],
      }),
      sourceOrder({
        id: 'cancelled-order',
        customer_name: 'Cancelled Customer',
        status: 'CANCELLED',
        cancelled_at: '2026-09-03T15:05:00.000Z',
        order_items: [
          { item_id: 'hidden', item_name_snapshot: 'Hidden Dish', qty: 99 },
        ],
      }),
      sourceOrder({
        id: 'void-order',
        status: 'VOID',
        order_items: [
          { item_id: 'hidden-void', item_name_snapshot: 'Hidden Void Dish', qty: 99 },
        ],
      }),
    ],
  );

  assert.equal(activity.eventId, 'event-1');
  assert.equal(activity.eventName, 'Friday Lunch');
  assert.equal(activity.orderCount, 2);
  assert.equal(activity.dishCount, 5);
  assert.equal(activity.sharedOrderCount, 1);
  assert.deepEqual(activity.orders, [
    {
      firstName: 'Alice',
      items: [
        { itemId: 'noodles', name: 'Beef Noodles', quantity: 2 },
      ],
    },
  ]);
  assert.deepEqual(activity.itemCounts, {
    noodles: { quantity: 2, orderCount: 1 },
    rice: { quantity: 3, orderCount: 1 },
  });

  const serialized = JSON.stringify(activity);
  for (const privateValue of [
    'Bob',
    'Cancelled Customer',
    'customer_name',
    'customer_email',
    'customer_phone',
    'notes',
    'subtotal_cents',
    'unit_price_cents',
    'shared-order',
  ]) {
    assert.equal(serialized.includes(privateValue), false);
  }
});

test('buildPublicGroupActivity merges duplicate dish lines and counts one order once', () => {
  const activity = buildPublicGroupActivity(
    { id: 'event-1', name: 'Friday Lunch' },
    [
      sourceOrder({
        id: 'order-1',
        order_items: [
          { item_id: 'noodles', item_name_snapshot: 'Beef Noodles', qty: 1 },
          { item_id: 'noodles', item_name_snapshot: 'Beef Noodles', qty: 2 },
        ],
      }),
      sourceOrder({
        id: 'order-2',
        customer_name: 'David Lee',
        created_at: '2026-09-03T16:00:00.000Z',
        order_items: [
          { item_id: 'noodles', item_name_snapshot: 'Beef Noodles', qty: 1 },
        ],
      }),
    ],
  );

  assert.deepEqual(activity.itemCounts.noodles, {
    quantity: 4,
    orderCount: 2,
  });
  assert.deepEqual(activity.orders[1].items, [
    { itemId: 'noodles', name: 'Beef Noodles', quantity: 3 },
  ]);
});

test('preview and popular-item helpers stay compact and do not mutate activity', () => {
  const activity = buildPublicGroupActivity(
    { id: 'event-1', name: 'Friday Lunch' },
    [
      sourceOrder({ id: 'one', created_at: '2026-09-03T12:00:00.000Z' }),
      sourceOrder({ id: 'two', created_at: '2026-09-03T13:00:00.000Z' }),
      sourceOrder({ id: 'three', created_at: '2026-09-03T14:00:00.000Z' }),
      sourceOrder({ id: 'four', created_at: '2026-09-03T15:00:00.000Z' }),
    ],
  );
  const originalOrders = [...activity.orders];

  assert.equal(getActivityPreviewOrders(activity, 3).length, 3);
  assert.deepEqual(activity.orders, originalOrders);
  assert.deepEqual(getPopularItemIds(activity, 3), ['noodles']);
});

test('buildGroupUpdateMessage produces a count-led bilingual update and exact event link', () => {
  const traditional = buildGroupUpdateMessage({
    eventName: 'Friday Lunch',
    orderCount: 12,
    dishCount: 86,
    deadlineLabel: '9月 4日 3:00PM',
    englishDeadlineLabel: 'Sep 4 3:00PM',
    menuUrl: 'https://example.com/menu?event=event-1',
    locale: 'zh-Hant',
  });
  const simplified = buildGroupUpdateMessage({
    eventName: 'Friday Lunch',
    orderCount: 12,
    dishCount: 86,
    deadlineLabel: '9月 4日 3:00PM',
    menuUrl: 'https://example.com/menu?event=event-1',
    locale: 'zh-Hans',
  });

  assert.match(traditional, /已有 12 張團體訂單/);
  assert.match(traditional, /86 份餐點/);
  assert.match(traditional, /has 12 group orders/);
  assert.match(traditional, /Order by Sep 4 3:00PM/);
  assert.match(traditional, /https:\/\/example\.com\/menu\?event=event-1/);
  assert.match(simplified, /已有 12 张团体订单/);
  assert.match(simplified, /86 份餐点/);
  assert.doesNotMatch(simplified, /張團體訂單/);
});

test('zero-order admin update invites ordering without advertising a zero', () => {
  const message = buildGroupUpdateMessage({
    eventName: 'Friday Lunch',
    orderCount: 0,
    dishCount: 0,
    deadlineLabel: 'Sep 4 3:00PM',
    menuUrl: 'https://example.com/menu?event=event-1',
    locale: 'en',
  });

  assert.match(message, /open for ordering/i);
  assert.doesNotMatch(message, /0 group orders/i);
  assert.match(message, /https:\/\/example\.com\/menu\?event=event-1/);
});
