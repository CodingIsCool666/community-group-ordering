import assert from 'node:assert/strict';
import test from 'node:test';
import type { CartLine } from '@/lib/cart';
import { availableToAdd, findUnavailableItem } from '@/components/menu/use-availability';
import { createTranslator } from '@/lib/i18n';

const lines: CartLine[] = [
  { lineId: 'pork-mild', itemId: 'pork', quantity: 2, selections: [] },
  { lineId: 'pork-spicy', itemId: 'pork', quantity: 3, note: 'Spicy', selections: [] },
  { lineId: 'veggie', itemId: 'veggie', quantity: 9, selections: [] },
];

test('all variants consume the same item allowance', () => {
  assert.equal(availableToAdd({ pork: 6 }, lines, 'pork'), 1);
  assert.equal(availableToAdd({ pork: 4 }, lines, 'pork'), 0);
  assert.equal(findUnavailableItem({ pork: 5, veggie: null }, lines), undefined);
  assert.equal(findUnavailableItem({ pork: 4, veggie: null }, lines), 'pork');
  assert.equal(lines[0].quantity, 2);
});

test('zero and unknown availability block ordering; unlimited allows more', () => {
  assert.equal(availableToAdd({ pork: 0 }, [], 'pork'), 0);
  assert.equal(availableToAdd(null, [], 'pork'), 0);
  assert.equal(availableToAdd({}, [], 'pork'), 0);
  assert.ok(availableToAdd({ pork: null }, lines, 'pork') > 1000);
  assert.equal(findUnavailableItem({ veggie: null }, lines), 'pork');
});

test('sold out and stock conflict guidance support English and both Chinese variants', () => {
  const conflict = 'One or more items are sold out or no longer available in the quantity selected. Please update your cart.';
  assert.equal(createTranslator('en')('Sold out'), 'Sold out');
  for (const locale of ['zh-Hant', 'zh-Hans'] as const) {
    const t = createTranslator(locale);
    assert.equal(t('Sold out'), '已售完');
    assert.notEqual(t(conflict), conflict);
    assert.notEqual(t('Quantity limit per event (optional)'), 'Quantity limit per event (optional)');
  }
});
