import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEventQuantityLimit } from '@/lib/event-quantity-limit';

test('an empty quantity limit leaves an item unlimited', () => {
  for (const value of [null, undefined, '', '   ']) {
    assert.deepEqual(parseEventQuantityLimit(value), { success: true, value: null });
  }
});

test('quantity limits accept zero, positive integers, and the database maximum', () => {
  for (const [input, expected] of [['0', 0], ['20', 20], [' 20 ', 20], ['2147483647', 2147483647]] as const) {
    assert.deepEqual(parseEventQuantityLimit(input), { success: true, value: expected });
  }
});

test('quantity limits reject decimals, negative values, invalid input, and overflow', () => {
  const invalid = [
    '-1', '1.5', '20.0', '1e2', '+20', '0x14', '20 portions', 'Infinity',
    'NaN', '2147483648', '999999999999999999999999', 20, {}, ['20'],
  ];
  for (const value of invalid) {
    assert.deepEqual(parseEventQuantityLimit(value), { success: false }, String(value));
  }
});
