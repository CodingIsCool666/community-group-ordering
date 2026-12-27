export const MAX_EVENT_QUANTITY_LIMIT = 2147483647;

type QuantityLimitResult =
  | { success: true; value: number | null }
  | { success: false };

export const parseEventQuantityLimit = (input: unknown): QuantityLimitResult => {
  if (input == null) return { success: true, value: null };
  if (typeof input !== 'string') return { success: false };

  const value = input.trim();
  if (!value) return { success: true, value: null };
  if (!/^\d+$/.test(value)) return { success: false };

  const quantity = Number(value);
  if (!Number.isSafeInteger(quantity) || quantity > MAX_EVENT_QUANTITY_LIMIT) {
    return { success: false };
  }

  return { success: true, value: quantity };
};
