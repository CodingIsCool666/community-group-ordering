import { MenuCategory, MenuItem } from './menu';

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

export const buildLineId = (line: Omit<CartLine, 'lineId'>) => {
  const sortedSelections = [...line.selections].sort((a, b) =>
    `${a.optionId}:${a.valueId}`.localeCompare(`${b.optionId}:${b.valueId}`),
  );
  const selectionKey = sortedSelections
    .map((selection) => `${selection.optionId}-${selection.valueId}`)
    .join('|');
  return `${line.itemId}::${selectionKey}::${line.note ?? ''}`.trim();
};
