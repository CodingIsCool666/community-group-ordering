import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('group sharing is opt-out for new orders and private for historical orders', () => {
  const migration = read('supabase/migrations/0007_add_group_activity_sharing.sql');
  const checkout = read('src/components/checkout/checkout-client.tsx');
  const orderService = read('src/lib/orders-service.ts');

  assert.match(migration, /share_with_group\s+boolean\s+not null\s+default false/i);
  assert.match(checkout, /share_with_group:\s*true/);
  assert.match(checkout, /type="checkbox"/);
  assert.match(checkout, /t\('Show my first name and dishes to the group'\)/);
  assert.match(orderService, /share_with_group:\s*payload\.share_with_group/);
});

test('public activity route validates UUIDs, is briefly cached, and uses a safe service', () => {
  const route = read('src/app/api/events/[id]/activity/route.ts');

  assert.match(route, /z\.string\(\)\.uuid\(\)/);
  assert.match(route, /fetchPublicGroupActivityForEvent/);
  assert.match(route, /Cache-Control/);
  assert.match(route, /s-maxage=15/);
});

test('menu shows a compact three-order preview and ordered-item attention badges', () => {
  const menuPage = read('src/app/(public)/menu/page.tsx');
  const menuClient = read('src/components/menu/menu-client.tsx');
  const preview = read('src/components/group-activity/group-activity-preview.tsx');

  assert.match(menuPage, /fetchPublicGroupActivityForEvent/);
  assert.match(menuClient, /GroupActivityPreview/);
  assert.match(menuClient, /getPopularItemIds/);
  assert.match(menuClient, /t\('\{\{count\}\} ordered already'/);
  assert.match(preview, /getActivityPreviewOrders\(activity, 3\)/);
  assert.match(preview, /\/group-orders\?event=/);
  assert.match(preview, /text-sm/);
});

test('full group order page remains compact on mobile and keeps ordering one tap away', () => {
  const page = read('src/app/(public)/group-orders/page.tsx');
  const feed = read('src/components/group-activity/group-activity-feed.tsx');
  const polling = read('src/components/group-activity/use-group-activity.ts');

  assert.match(page, /GroupActivityFeed/);
  assert.match(feed, /text-sm/);
  assert.match(feed, /t\('\{\{name\}\} ordered'/);
  assert.match(feed, /t\('Back to menu'\)/);
  assert.match(feed, /MobileFooterBar/);
  assert.match(
    feed,
    /<div className="hidden md:block">[\s\S]*?className:\s*'justify-center'/,
    'the desktop back action should not duplicate the fixed mobile action',
  );
  assert.doesNotMatch(
    polling,
    /cache:\s*['"]no-store['"]/,
    'customer polling should honor the short shared cache instead of hitting the database per device',
  );
});

test('admin copy action is large, open-event scoped, bilingual, and uses fresh counts', () => {
  const eventRow = read('src/app/(staff)/admin/admin/events/event-row.tsx');

  assert.match(eventRow, /event\.status === 'OPEN'/);
  assert.match(eventRow, /fetch\(`\/api\/events\/\$\{event\.id\}\/activity`/);
  assert.match(eventRow, /buildGroupUpdateMessage/);
  assert.match(eventRow, /navigator\.clipboard\.writeText/);
  assert.match(eventRow, /min-h-11/);
  assert.match(eventRow, /t\('Copy group update'\)/);
});

test('new customer and admin language has English, Traditional, and Simplified Chinese', () => {
  const dictionary = read('src/lib/i18n/dictionary.ts');
  const requiredKeys = [
    'The group is ordering',
    'See what everyone ordered',
    '{{count}} ordered already',
    '{{name}} ordered',
    'Show my first name and dishes to the group',
    'Copy group update',
    'Your contact details, notes, and allergies always stay private.',
  ];

  for (const key of requiredKeys) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const entryPattern = new RegExp(
      `"${escapedKey}"\\s*:\\s*\\{[\\s\\S]*?en\\s*:[\\s\\S]*?"zh-Hant"\\s*:[\\s\\S]*?"zh-Hans"\\s*:`,
    );
    assert.match(dictionary, entryPattern, `missing complete translations for ${key}`);
  }
});
