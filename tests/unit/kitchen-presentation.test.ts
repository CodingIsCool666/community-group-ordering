import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getKitchenItemOptionPresentation,
  getKitchenNotePresentation,
} from '@/lib/kitchen-presentation';

test('getKitchenNotePresentation hides empty notes', () => {
  assert.deepEqual(getKitchenNotePresentation(null), {
    hasNote: false,
    note: '',
  });
  assert.deepEqual(getKitchenNotePresentation('   '), {
    hasNote: false,
    note: '',
  });
});

test('getKitchenNotePresentation trims and exposes non-empty notes', () => {
  assert.deepEqual(getKitchenNotePresentation('  no onions  '), {
    hasNote: true,
    note: 'no onions',
  });
});

test('getKitchenItemOptionPresentation identifies stored item notes', () => {
  assert.deepEqual(
    getKitchenItemOptionPresentation({
      option_value_id: null,
      label_snapshot: 'Order Note: sauce on the side',
    }),
    {
      isNote: true,
      label: 'Order Note: sauce on the side',
    },
  );
  assert.deepEqual(
    getKitchenItemOptionPresentation({
      option_value_id: 'spice-medium',
      label_snapshot: 'Spice: Medium',
    }),
    {
      isNote: false,
      label: 'Spice: Medium',
    },
  );
});
