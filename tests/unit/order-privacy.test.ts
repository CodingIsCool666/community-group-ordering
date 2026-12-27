import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('customer pages do not reveal other orders or their counts', () => {
  const menuPage = read('src/app/(public)/menu/page.tsx');
  const menuClient = read('src/components/menu/menu-client.tsx');

  assert.doesNotMatch(menuPage, /fetchPublicGroupActivityForEvent|initialActivity/);
  assert.doesNotMatch(menuClient, /GroupActivityPreview|useGroupActivity|orderedCount|popularItemIds/);
  assert.equal(existsSync(join(root, 'src/app/(public)/group-orders/page.tsx')), false);
  assert.equal(existsSync(join(root, 'src/app/api/events/[id]/activity/route.ts')), false);
});

test('new orders cannot opt in to public sharing', () => {
  const checkout = read('src/components/checkout/checkout-client.tsx');
  const orderService = read('src/lib/orders-service.ts');

  assert.doesNotMatch(checkout, /share_with_group|Show my first name and dishes to the group/);
  assert.doesNotMatch(orderService, /share_with_group:\s*payload\.share_with_group/);
});

test('admin menu link does not require public activity or include order totals', () => {
  const eventRow = read('src/app/(staff)/admin/admin/events/event-row.tsx');

  assert.match(eventRow, /buildPortableMenuUrl/);
  assert.doesNotMatch(eventRow, /\/activity|buildGroupUpdateMessage|orderCount|dishCount/);
});
