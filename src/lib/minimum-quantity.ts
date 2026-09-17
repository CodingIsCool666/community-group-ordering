type QuantityRule = { min_quantity?: number | null };

export const getMinimumQuantity = (item: QuantityRule): number =>
  Number.isInteger(item.min_quantity) && (item.min_quantity ?? 0) > 0
    ? item.min_quantity!
    : 1;

export const meetsMinimumQuantity = (item: QuantityRule, quantity: number) =>
  Number.isSafeInteger(quantity) && quantity >= getMinimumQuantity(item);

export const MINIMUM_QUANTITY_ERROR = '{{item}} requires at least {{minimum}} per selection.';

export class MinimumQuantityError extends Error {
  readonly errorKey = MINIMUM_QUANTITY_ERROR;
  readonly errorParams: { item: string; minimum: number };

  constructor(item: QuantityRule & { name: string }) {
    const minimum = getMinimumQuantity(item);
    super(`${item.name} requires at least ${minimum} per selection.`);
    this.name = 'MinimumQuantityError';
    this.errorParams = { item: item.name, minimum };
  }
}

// Shared by new orders and order edits; always use the current database rule.
export const assertMinimumQuantity = (
  item: QuantityRule & { name: string },
  quantity: number,
) => {
  if (!meetsMinimumQuantity(item, quantity)) throw new MinimumQuantityError(item);
};
