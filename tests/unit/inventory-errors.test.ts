import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EventUnavailableError,
  ItemQuantityUnavailableError,
  ITEM_QUANTITY_UNAVAILABLE_MESSAGE,
  inventoryErrorFromDatabase,
} from '../../src/lib/inventory-errors';

test('stock errors expose a stable message and only a validated item identifier', () => {
  const itemId = '00000000-0000-4000-8000-000000000444';
  const error = inventoryErrorFromDatabase({ message: 'ITEM_QUANTITY_UNAVAILABLE', details: itemId });
  assert.ok(error instanceof ItemQuantityUnavailableError);
  assert.equal(error.code, 'ITEM_QUANTITY_UNAVAILABLE');
  assert.equal(error.message, ITEM_QUANTITY_UNAVAILABLE_MESSAGE);
  assert.equal(error.itemId, itemId);

  for (const details of ['database connection information', '<script>alert(1)</script>', null, 123]) {
    const result = inventoryErrorFromDatabase({ message: 'ITEM_QUANTITY_UNAVAILABLE', details });
    assert.ok(result instanceof ItemQuantityUnavailableError);
    assert.equal(result.itemId, undefined);
    assert.equal(result.message, ITEM_QUANTITY_UNAVAILABLE_MESSAGE);
  }
});

test('closed event errors have a stable customer-safe code and message', () => {
  const error = inventoryErrorFromDatabase({ message: 'EVENT_UNAVAILABLE', details: 'private database detail' });
  assert.ok(error instanceof EventUnavailableError);
  assert.equal(error.code, 'EVENT_UNAVAILABLE');
  assert.equal(error.message, 'Ordering window is closed for this event.');
});

test('unknown database failures are not treated as inventory errors', () => {
  for (const error of [null, undefined, 'ITEM_QUANTITY_UNAVAILABLE', {}, { message: 'PGRST202' }, { message: 'internal SQL error' }]) {
    assert.equal(inventoryErrorFromDatabase(error), null);
  }
});
