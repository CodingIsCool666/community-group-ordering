import { createTranslator, type Locale } from './i18n';

const EXCLUDED_ORDER_STATUSES = new Set([
  'CANCELLED',
  'VOID',
  'REFUNDED',
]);
const COMPOUND_CHINESE_SURNAMES = [
  '歐陽',
  '司馬',
  '上官',
  '諸葛',
  '夏侯',
  '皇甫',
  '尉遲',
  '公孫',
  '慕容',
  '令狐',
  '司徒',
] as const;
const MAX_PREVIEW_ORDERS = 3;
const MAX_POPULAR_ITEMS = 3;

export type GroupActivitySourceItem = {
  item_id: string | null;
  item_name_snapshot: string;
  qty: number;
};

export type GroupActivitySourceOrder = {
  id?: string;
  customer_name: string;
  share_with_group: boolean;
  status: string;
  cancelled_at: string | null;
  created_at?: string;
  order_items: GroupActivitySourceItem[];
};

export type PublicGroupActivityItem = {
  itemId: string | null;
  name: string;
  quantity: number;
};

export type PublicGroupActivityOrder = {
  firstName: string;
  items: PublicGroupActivityItem[];
};

export type PublicGroupActivity = {
  eventId: string;
  eventName: string;
  orderCount: number;
  dishCount: number;
  sharedOrderCount: number;
  orders: PublicGroupActivityOrder[];
  itemCounts: Record<string, { quantity: number; orderCount: number }>;
};

type ActivityEvent = {
  id: string;
  name: string;
};

type GroupUpdateMessageInput = {
  eventName: string;
  orderCount: number;
  dishCount: number;
  deadlineLabel: string;
  englishDeadlineLabel?: string;
  menuUrl: string;
  locale: Locale;
};

const normalizeQuantity = (quantity: number) => {
  if (!Number.isFinite(quantity)) return 0;
  return Math.max(0, Math.trunc(quantity));
};

const normalizeDisplayText = (value: string, maxLength: number) =>
  value
    .replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, maxLength);

const isValidActivityOrder = (order: GroupActivitySourceOrder) =>
  order.cancelled_at === null &&
  !EXCLUDED_ORDER_STATUSES.has(order.status.trim().toUpperCase());

/**
 * Returns the smallest useful public portion of a customer's name. Chinese
 * names are commonly written surname-first, while space-delimited names are
 * commonly given-name-first.
 */
export const getPublicFirstName = (customerName: string) => {
  const normalized = normalizeDisplayText(
    customerName.replace(/\s+/g, ' '),
    80,
  );
  if (!normalized) return 'Guest';

  const compactChineseName = normalized.replace(/\s/g, '');
  if (/^\p{Script=Han}+$/u.test(compactChineseName)) {
    const compoundSurname = COMPOUND_CHINESE_SURNAMES.find((surname) =>
      compactChineseName.startsWith(surname),
    );
    const surnameLength = compoundSurname?.length ?? 1;
    const givenName = compactChineseName.slice(surnameLength);
    return givenName || compactChineseName;
  }

  return normalized.split(' ')[0] || 'Guest';
};

const mergePublicOrderItems = (
  sourceItems: GroupActivitySourceItem[],
): PublicGroupActivityItem[] => {
  const mergedItems = new Map<string, PublicGroupActivityItem>();

  sourceItems.forEach((item) => {
    const quantity = normalizeQuantity(item.qty);
    if (quantity === 0) return;

    const name = normalizeDisplayText(item.item_name_snapshot, 160);
    const key = item.item_id ? `id:${item.item_id}` : `name:${name}`;
    const existing = mergedItems.get(key);
    mergedItems.set(key, {
      itemId: item.item_id,
      name: existing?.name || name,
      quantity: (existing?.quantity ?? 0) + quantity,
    });
  });

  return Array.from(mergedItems.values());
};

export const createEmptyGroupActivity = (
  event: ActivityEvent,
): PublicGroupActivity => ({
  eventId: event.id,
  eventName: event.name,
  orderCount: 0,
  dishCount: 0,
  sharedOrderCount: 0,
  orders: [],
  itemCounts: {},
});

export const buildPublicGroupActivity = (
  event: ActivityEvent,
  sourceOrders: GroupActivitySourceOrder[],
): PublicGroupActivity => {
  const validOrders = sourceOrders
    .map((order, sourceIndex) => ({ order, sourceIndex }))
    .filter(({ order }) => isValidActivityOrder(order))
    .sort((first, second) => {
      const firstTime = Date.parse(first.order.created_at ?? '');
      const secondTime = Date.parse(second.order.created_at ?? '');
      const normalizedFirstTime = Number.isFinite(firstTime) ? firstTime : 0;
      const normalizedSecondTime = Number.isFinite(secondTime) ? secondTime : 0;
      return (
        normalizedSecondTime - normalizedFirstTime ||
        first.sourceIndex - second.sourceIndex
      );
    })
    .map(({ order }) => order);
  const itemCounts: PublicGroupActivity['itemCounts'] = {};

  let dishCount = 0;
  validOrders.forEach((order) => {
    const itemIdsInOrder = new Set<string>();

    order.order_items.forEach((item) => {
      const quantity = normalizeQuantity(item.qty);
      dishCount += quantity;
      if (!item.item_id || quantity === 0) return;

      const current = itemCounts[item.item_id] ?? {
        quantity: 0,
        orderCount: 0,
      };
      itemCounts[item.item_id] = {
        quantity: current.quantity + quantity,
        orderCount:
          current.orderCount + (itemIdsInOrder.has(item.item_id) ? 0 : 1),
      };
      itemIdsInOrder.add(item.item_id);
    });
  });

  const sharedOrders = validOrders.filter((order) => order.share_with_group);
  const orders = sharedOrders.map((order) => ({
    firstName: getPublicFirstName(order.customer_name),
    items: mergePublicOrderItems(order.order_items),
  }));

  return {
    eventId: event.id,
    eventName: event.name,
    orderCount: validOrders.length,
    dishCount,
    sharedOrderCount: sharedOrders.length,
    orders,
    itemCounts,
  };
};

export const getActivityPreviewOrders = (
  activity: PublicGroupActivity,
  limit = MAX_PREVIEW_ORDERS,
) => {
  const safeLimit = Math.max(0, Math.min(Math.trunc(limit), MAX_PREVIEW_ORDERS));
  return activity.orders.slice(0, safeLimit);
};

export const getPopularItemIds = (
  activity: PublicGroupActivity,
  limit = MAX_POPULAR_ITEMS,
) => {
  const safeLimit = Math.max(0, Math.min(Math.trunc(limit), MAX_POPULAR_ITEMS));
  return Object.entries(activity.itemCounts)
    .filter(([, counts]) => counts.quantity >= 2)
    .sort(([firstId, first], [secondId, second]) =>
      second.quantity - first.quantity ||
      second.orderCount - first.orderCount ||
      firstId.localeCompare(secondId),
    )
    .slice(0, safeLimit)
    .map(([itemId]) => itemId);
};

export const buildGroupUpdateMessage = ({
  eventName,
  orderCount,
  dishCount,
  deadlineLabel,
  englishDeadlineLabel = deadlineLabel,
  menuUrl,
  locale,
}: GroupUpdateMessageInput) => {
  const chineseLocale: Locale = locale === 'zh-Hans' ? 'zh-Hans' : 'zh-Hant';
  const chinese = createTranslator(chineseLocale);
  const english = createTranslator('en');
  const summaryKey =
    orderCount > 0
      ? '{{event}} has {{orders}} group orders ({{dishes}} dishes).'
      : '{{event}} is open for ordering.';
  const summaryParams = {
    event: eventName,
    orders: orderCount,
    dishes: dishCount,
  };
  const chineseDeadlineParams = { deadline: deadlineLabel, url: menuUrl };
  const englishDeadlineParams = { deadline: englishDeadlineLabel, url: menuUrl };

  return [
    chinese(summaryKey, summaryParams),
    chinese('Order by {{deadline}}: {{url}}', chineseDeadlineParams),
    '',
    english(summaryKey, summaryParams),
    english('Order by {{deadline}}: {{url}}', englishDeadlineParams),
  ].join('\n');
};
