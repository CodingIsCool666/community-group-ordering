import { MenuCategory, MenuItem } from './menu';
import { meetsMinimumQuantity } from './minimum-quantity';

export type CartSelection = {
  optionId: string;
  valueId: string;
};

export type CartLine = {
  lineId: string;
  itemId: string;
  quantity: number;
  note?: string;
  selections: CartSelection[];
};

export type CartState = {
  lines: CartLine[];
};

export type ScopedCartSnapshot = {
  version: 1;
  eventId: string | null;
  lines: CartLine[];
  savedAt: number;
};

type CartScope = CartState & {
  eventId: string | null;
  hydrated: boolean;
};

const EMPTY_CART_LINES: CartLine[] = [];

export const getScopedCartLines = (
  scope: CartScope,
  eventId: string | null | undefined,
) =>
  scope.hydrated && Boolean(eventId) && scope.eventId === eventId
    ? scope.lines
    : EMPTY_CART_LINES;

const isCartSelection = (value: unknown): value is CartSelection => {
  if (!value || typeof value !== 'object') return false;
  const selection = value as Partial<CartSelection>;
  return (
    typeof selection.optionId === 'string' &&
    typeof selection.valueId === 'string'
  );
};

export const isCartLine = (value: unknown): value is CartLine => {
  if (!value || typeof value !== 'object') return false;
  const line = value as Partial<CartLine>;
  return (
    typeof line.lineId === 'string' &&
    typeof line.itemId === 'string' &&
    typeof line.quantity === 'number' &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0 &&
    (line.note === undefined || typeof line.note === 'string') &&
    Array.isArray(line.selections) &&
    line.selections.every(isCartSelection)
  );
};

export const createScopedCartSnapshot = (
  eventId: string | null | undefined,
  lines: CartLine[],
): string =>
  JSON.stringify({
    version: 1,
    eventId: eventId ?? null,
    lines,
    savedAt: Date.now(),
  } satisfies ScopedCartSnapshot);

export const reconcileScopedCartSnapshot = (
  stored: string | null | undefined,
  eventId: string | null | undefined,
): CartLine[] => {
  if (!stored || !eventId) return [];
  try {
    const parsed = JSON.parse(stored) as Partial<ScopedCartSnapshot>;
    if (
      parsed.version !== 1 ||
      parsed.eventId !== eventId ||
      !Array.isArray(parsed.lines) ||
      !parsed.lines.every(isCartLine)
    ) {
      return [];
    }
    return parsed.lines;
  } catch {
    return [];
  }
};

export const findMenuItem = (
  menu: MenuCategory[],
  itemId: string,
): MenuItem | undefined =>
  menu
    .flatMap((category) => category.items ?? [])
    .find((item) => item.id === itemId);

export const getValuePrice = (item: MenuItem, valueId: string) => {
  for (const option of item.options ?? []) {
    const value = option.values?.find((entry) => entry.id === valueId);
    if (value) return value.price_delta_cents ?? 0;
  }
  return 0;
};

export const calculateLineTotal = (menu: MenuCategory[], line: CartLine) => {
  const item = findMenuItem(menu, line.itemId);
  if (!item) return 0;
  const modifiersTotal = line.selections.reduce((sum, selection) => {
    return sum + getValuePrice(item, selection.valueId);
  }, 0);
  return (item.price_cents + modifiersTotal) * line.quantity;
};

export const calculateCartSubtotal = (menu: MenuCategory[], cart: CartState) =>
  cart.lines.reduce((sum, line) => sum + calculateLineTotal(menu, line), 0);

export const findQuantityViolation = (menu: MenuCategory[], lines: CartLine[]) => {
  for (const line of lines) {
    const item = findMenuItem(menu, line.itemId);
    if (item && !meetsMinimumQuantity(item, line.quantity)) return item;
  }
  return null;
};

export const buildLineId = (line: Omit<CartLine, 'lineId'>) => {
  const sortedSelections = [...line.selections].sort((a, b) =>
    `${a.optionId}:${a.valueId}`.localeCompare(`${b.optionId}:${b.valueId}`),
  );
  const selectionKey = sortedSelections
    .map((selection) => `${selection.optionId}-${selection.valueId}`)
    .join('|');
  return `${line.itemId}::${selectionKey}::${line.note ?? ''}`.trim();
};
