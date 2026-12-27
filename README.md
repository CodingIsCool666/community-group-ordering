# Dumpling Order

A customer chooses a pickup window, orders dumplings and receives a code. The kitchen uses that code to find the order, check payment and hand over the bags.

[Portfolio evidence and version links](https://github.com/CodingIsCool666/community-group-ordering/blob/main/EVIDENCE.md) · [Earlier Group Ordering app](https://github.com/CodingIsCool666/community-group-ordering/tree/main)

## Follow one order

1. [Selecting a dish](src/components/menu/menu-item-card.tsx) opens its quantity controls. The whole row is a button.
2. [Checkout](src/components/checkout/checkout-client.tsx) lets a customer confirm a possible repeat order. The [order service](src/lib/orders-service.ts) checks the cart and calls PostgreSQL.
3. [Migration 0012](supabase/migrations/0012_add_window_item_limits.sql) locks the pickup window, checks the limit for each dish and saves the order in one transaction.
4. The [kitchen](src/app/%28staff%29/kitchen/kitchen-client.tsx) offers **Picked up** for prepaid orders and **Paid & picked up** for orders paid at handoff.

## Run the last-bag test

The [integration tests](tests/integration/event-inventory.test.mjs) use a disposable PostgreSQL cluster on localhost. The [runner](tests/integration/local-postgres.mjs) generates a temporary password, applies all twelve migrations, runs the tests with synthetic orders and removes the cluster. No Supabase account or application credentials are needed.

From the root of this branch, use Node.js 22 and npm as a regular user. On Windows with PowerShell, run

```powershell
$env:INVENTORY_TEST_RUNTIME = Join-Path $env:TEMP ("inventory-" + [guid]::NewGuid())
npm install --prefix $env:INVENTORY_TEST_RUNTIME --no-save --no-package-lock embedded-postgres@18.4.0-beta.17 pg@8.23.1
node --test tests/integration/event-inventory.test.mjs
```

On macOS or Linux with a supported PostgreSQL binary, run

```sh
export INVENTORY_TEST_RUNTIME="$(mktemp -d)"
npm install --prefix "$INVENTORY_TEST_RUNTIME" --no-save --no-package-lock embedded-postgres@18.4.0-beta.17 pg@8.23.1
node --test tests/integration/event-inventory.test.mjs
```

The runner reports 21 passes because it counts the parent test and 20 scenarios. Compare the [December 20 run](tests/integration/results/december-20.tap) with the [public source rerun](tests/integration/results/verification.tap). Scenario 8 races two customers for one bag. Scenario 10 checks that approving a repeat order still enforces stock limits.

For the separate unit tests, run `npm ci --include=optional` followed by `node --import tsx --test "tests/unit/*.test.ts"`.

## About this copy

The source snapshots cover four February and March builds and the December 21, 2026 implementation. The commit dates show when the public copies were assembled. The snapshot descriptions give the original build dates. Contact details, payment instructions, pickup locations, branding and production URLs have been removed or replaced with examples. Deployment configuration, live data, private assets and the seed import are omitted. Use a separate test database if you run the full app.
