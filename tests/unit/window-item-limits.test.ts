import assert from 'node:assert/strict';
import test from 'node:test';
import { parseWindowItemLimits, readWindowItemLimitPages, type WindowItemLimitOverride } from '@/lib/window-item-limits';

const item = '00000000-0000-4000-8000-000000000444';
const another = '00000000-0000-4000-8000-000000000445';

test('window limits distinguish inherited, explicit unlimited, and custom zero', () => {
  const entries = [
    { item_id: item, mode: 'default', quantity_limit: null },
    { item_id: another, mode: 'unlimited', quantity_limit: null },
  ];
  assert.deepEqual(parseWindowItemLimits(JSON.stringify(entries)), entries);
  for (const quantity_limit of [0, 10, 20, 2147483647]) {
    const custom = [{ item_id: item, mode: 'custom', quantity_limit }];
    assert.deepEqual(parseWindowItemLimits(JSON.stringify(custom)), custom);
  }
});

test('window limits reject malformed modes, identifiers, quantities, and duplicates', () => {
  for (const entry of [
    { item_id: 'bad-id', mode: 'custom', quantity_limit: 10 },
    { item_id: item, mode: 'invalid', quantity_limit: 10 },
    ...[-1, 1.5, 2147483648, null, '', '20'].map((quantity_limit) => ({ item_id: item, mode: 'custom', quantity_limit })),
    { item_id: item, mode: 'unlimited', quantity_limit: 20 },
    { item_id: item, mode: 'default', quantity_limit: 20 },
    { item_id: item, mode: 'custom', quantity_limit: 10, event_id: another },
  ]) {
    assert.equal(parseWindowItemLimits(JSON.stringify([entry])), null, JSON.stringify(entry));
  }
  const valid = { item_id: item, mode: 'custom', quantity_limit: 10 };
  assert.equal(parseWindowItemLimits(JSON.stringify([valid, valid])), null);
});

test('window limits reject missing, malformed, empty, and oversized submissions', () => {
  for (const input of [null, undefined, {}, 'not json', '{}', '[]', 'null', '1', '"text"']) {
    assert.equal(parseWindowItemLimits(input), null);
  }
  assert.equal(parseWindowItemLimits(' '.repeat(100_001)), null);
});

test('all saved window overrides load even when the database truncates each page', async () => {
  const rows: WindowItemLimitOverride[] = Array.from({ length: 7 }, (_, index) => ({
    event_id: String(index), item_id: item, quantity_limit: index,
  }));
  const offsets: number[] = [];
  const result = await readWindowItemLimitPages(async (offset) => {
    offsets.push(offset);
    return rows.slice(offset, offset + 2);
  });
  assert.deepEqual(result, rows);
  assert.deepEqual(offsets, [0, 2, 4, 6, 7]);
});

test('a failed page never returns partial override settings as editable defaults', async () => {
  await assert.rejects(() => readWindowItemLimitPages(async (offset) => {
    if (offset) throw new Error('Database unavailable');
    return [{ event_id: another, item_id: item, quantity_limit: 20 }];
  }), /Database unavailable/);
});
