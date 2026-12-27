import assert from 'node:assert/strict';
import test from 'node:test';
import { getScopedCartLines } from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';

test('cart quantities stay within the selected ordering event', () => {
  const cart = useCartStore;
  cart.getState().scopeEvent('event-a');
  cart.getState().clear();
  cart.getState().addLine({ itemId: 'dumplings', quantity: 2, selections: [] });
  const originalLines = cart.getState().lines;
  assert.equal(getScopedCartLines(cart.getState(), 'event-a')[0].quantity, 2);
  assert.deepEqual(getScopedCartLines(cart.getState(), 'event-b'), []);

  cart.getState().scopeEvent('event-a');
  assert.equal(cart.getState().lines, originalLines);
  cart.getState().scopeEvent('event-b');
  assert.deepEqual(cart.getState().lines, []);
  cart.getState().addLine({ itemId: 'dumplings', quantity: 1, selections: [] });
  assert.equal(getScopedCartLines(cart.getState(), 'event-b')[0].quantity, 1);
  assert.deepEqual(getScopedCartLines(cart.getState(), 'event-a'), []);
});

test('no active event exposes or accepts an order cart', () => {
  useCartStore.getState().scopeEvent(null);
  useCartStore.getState().addLine({ itemId: 'dumplings', quantity: 1, selections: [] });
  assert.deepEqual(useCartStore.getState().lines, []);
  assert.deepEqual(getScopedCartLines(useCartStore.getState(), null), []);
});
