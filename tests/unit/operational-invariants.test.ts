import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readProjectFile = (relativePath: string) =>
  readFile(new URL(`../../${relativePath}`, import.meta.url), 'utf8');

test('kitchen keeps the pending, ready, picked-up workflow', async () => {
  const kitchenClient = await readProjectFile(
    'src/app/(staff)/kitchen/kitchen-client.tsx',
  );
  const statusRoute = await readProjectFile(
    'src/app/api/orders/[id]/status/route.ts',
  );

  assert.match(
    kitchenClient,
    /const WORKFLOW_STATUSES[^=]*= \['PENDING', 'READY', 'PICKED_UP'\]/,
  );
  assert.match(
    statusRoute,
    /\['PENDING', 'READY', 'PICKED_UP', 'CANCELLED'\]/,
  );
});

test('individual and event print routes remain wired', async () => {
  const printButton = await readProjectFile(
    'src/components/kitchen/PrintOrderButton.tsx',
  );
  const kitchenClient = await readProjectFile(
    'src/app/(staff)/kitchen/kitchen-client.tsx',
  );

  assert.match(printButton, /href={`\/admin\/kitchen\/print\/\$\{orderId\}`}/);
  assert.match(printButton, /target="_blank"/);
  assert.match(
    kitchenClient,
    /const url = `\/admin\/kitchen\/print\/event\/\$\{eventId\}`/,
  );
});

test('shared passcode authentication contract remains in place', async () => {
  const authSource = await readProjectFile('src/lib/auth.ts');

  assert.match(authSource, /process\.env\.ADMIN_PASSCODE/);
  assert.match(authSource, /const ADMIN_COOKIE = 'admin_session'/);
  assert.match(authSource, /export const verifyAdminPasscode/);
});

test('admin menu keeps a direct customer menu preview action', async () => {
  const adminMenuPage = await readProjectFile(
    'src/app/(staff)/admin/admin/menu/page.tsx',
  );

  assert.match(adminMenuPage, /href="\/menu"/);
  assert.match(adminMenuPage, /target="_blank"/);
  assert.match(adminMenuPage, /t\('Preview menu'\)/);
});
