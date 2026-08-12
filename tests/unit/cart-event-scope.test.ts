import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createScopedCartSnapshot,
  getScopedCartLines,
  reconcileScopedCartSnapshot,
  type CartLine,
} from '@/lib/cart';

const line = (itemId: string): CartLine => ({
  lineId: `${itemId}::::`,
  itemId,
  quantity: 1,
  selections: [],
});

test('getScopedCartLines never exposes lines from a different or unhydrated event scope', () => {
  const scopedLines = [line('item-a')];

  assert.deepEqual(
    getScopedCartLines(
      { eventId: 'event-a', hydrated: true, lines: scopedLines },
      'event-a',
    ),
    scopedLines,
  );
  assert.deepEqual(
    getScopedCartLines(
      { eventId: 'event-a', hydrated: true, lines: scopedLines },
      'event-b',
    ),
    [],
  );
  assert.deepEqual(
    getScopedCartLines(
      { eventId: 'event-a', hydrated: false, lines: scopedLines },
      'event-a',
    ),
    [],
  );
});

test('getScopedCartLines returns a stable empty snapshot for React store selectors', () => {
  const scope = { eventId: 'event-a', hydrated: true, lines: [line('item-a')] };

  assert.equal(
    getScopedCartLines(scope, 'event-b'),
    getScopedCartLines(scope, 'event-b'),
  );
});

test('reconcileScopedCartSnapshot restores only matching event carts', () => {
  const eventALines = [line('item-a')];
  const eventBLines = [line('item-b')];
  const eventASnapshot = createScopedCartSnapshot('event-a', eventALines);
  const eventBSnapshot = createScopedCartSnapshot('event-b', eventBLines);

  assert.deepEqual(
    reconcileScopedCartSnapshot(eventASnapshot, 'event-a'),
    eventALines,
  );
  assert.deepEqual(
    reconcileScopedCartSnapshot(eventASnapshot, 'event-b'),
    [],
  );
  assert.deepEqual(
    reconcileScopedCartSnapshot(eventBSnapshot, 'event-b'),
    eventBLines,
  );
});

test('reconcileScopedCartSnapshot ignores malformed storage payloads', () => {
  assert.deepEqual(reconcileScopedCartSnapshot(null, 'event-a'), []);
  assert.deepEqual(reconcileScopedCartSnapshot('{not-json', 'event-a'), []);
  assert.deepEqual(
    reconcileScopedCartSnapshot(
      JSON.stringify({ eventId: 'event-a', lines: [{ itemId: 123 }] }),
      'event-a',
    ),
    [],
  );
});
