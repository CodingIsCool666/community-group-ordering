export const ITEM_QUANTITY_UNAVAILABLE_MESSAGE =
  'One or more items are sold out or no longer available in the quantity selected. Please update your cart.';

export class ItemQuantityUnavailableError extends Error {
  readonly code = 'ITEM_QUANTITY_UNAVAILABLE';

  constructor(readonly itemId?: string) {
    super(ITEM_QUANTITY_UNAVAILABLE_MESSAGE);
    this.name = 'ItemQuantityUnavailableError';
  }
}

export class EventUnavailableError extends Error {
  readonly code = 'EVENT_UNAVAILABLE';

  constructor() {
    super('Ordering window is closed for this event.');
    this.name = 'EventUnavailableError';
  }
}

// Translate only known database errors. SQL details never become customer text.
export const inventoryErrorFromDatabase = (error: unknown) => {
  if (!error || typeof error !== 'object' || !('message' in error)) return null;
  if (error.message === 'EVENT_UNAVAILABLE') return new EventUnavailableError();
  if (error.message !== 'ITEM_QUANTITY_UNAVAILABLE') return null;

  const details = 'details' in error ? error.details : undefined;
  const itemId = typeof details === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(details)
    ? details
    : undefined;
  return new ItemQuantityUnavailableError(itemId);
};
