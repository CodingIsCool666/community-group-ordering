# Community Group Ordering · Portfolio evidence

[Open Dumpling Order](https://github.com/CodingIsCool666/community-group-ordering/tree/dumpling-order) · [Earlier ordering app](https://github.com/CodingIsCool666/community-group-ordering/tree/main) · [Run the database tests](https://github.com/CodingIsCool666/community-group-ordering/tree/dumpling-order#run-the-last-bag-test)

The two apps share a starting point. The September menu examples come from the earlier ordering app on `main`. The kitchen redesign and per-window inventory belong to `dumpling-order`.

## Find a version from the portfolio

The printed IDs refer to the original development repositories. Publishing privacy-edited copies changed the Git IDs. Each row links to the public commit and the relevant lines in that version. The four February and March entries are selected source snapshots. Dates refer to the original builds in Texas.

| Page | Printed ID | Public commit | Build date | What to look for |
| --- | --- | --- | --- | --- |
| 2–3 | `364de9c` | [`777aaaf`](https://github.com/CodingIsCool666/community-group-ordering/commit/777aaafe8edbae8c12b8009554dd3004707b588d) | Oct 15, 2025 | [Four links in the header](https://github.com/CodingIsCool666/community-group-ordering/blob/777aaafe8edbae8c12b8009554dd3004707b588d/src/app/layout.tsx#L27-L32) |
| 2 | `08c78e6` | [`73fd40d`](https://github.com/CodingIsCool666/community-group-ordering/commit/73fd40d3e8c52dad0ea959b8fb13f88f005dc230) | Oct 18 | [Navigation moves into a mobile menu](https://github.com/CodingIsCool666/community-group-ordering/blob/73fd40d3e8c52dad0ea959b8fb13f88f005dc230/src/app/layout.tsx#L87-L108) |
| 3 | `a6a5ea3` | [`af06990`](https://github.com/CodingIsCool666/community-group-ordering/commit/af069904390681c264a83fac6438cc0315aed919) | Oct 28 | [Checkout reads the selected pickup window](https://github.com/CodingIsCool666/community-group-ordering/blob/af069904390681c264a83fac6438cc0315aed919/src/app/%28public%29/checkout/page.tsx#L17-L39) |
| 3 | `aed5601` | [`f99a794`](https://github.com/CodingIsCool666/community-group-ordering/commit/f99a794a941b54ca8d1870fcba661fd966333f55) | Oct 28 | [The menu passes the event ID to checkout](https://github.com/CodingIsCool666/community-group-ordering/blob/f99a794a941b54ca8d1870fcba661fd966333f55/src/components/menu/menu-client.tsx#L506-L510) |
| 5 | `8cf9ef9` | [`1e9d013`](https://github.com/CodingIsCool666/community-group-ordering/commit/1e9d01357383df872e932f6caa0f024af1efdb22) | Feb 1, 2026 | [Phone lookup returns the newest match](https://github.com/CodingIsCool666/community-group-ordering/blob/1e9d01357383df872e932f6caa0f024af1efdb22/src/app/api/orders/lookup/route.ts#L46-L54) |
| 5 | `f349a37` | [`9b651bf`](https://github.com/CodingIsCool666/community-group-ordering/commit/9b651bfb6a8a5dc7d5bcd6cd9ee5317ab7e07569) | Feb 20 | [Lookup returns up to 100 matches from the current month](https://github.com/CodingIsCool666/community-group-ordering/blob/9b651bfb6a8a5dc7d5bcd6cd9ee5317ab7e07569/src/app/api/orders/lookup/route.ts#L65-L73) |
| 7 | `dc076e6` | [`b6ebded`](https://github.com/CodingIsCool666/community-group-ordering/commit/b6ebded30cc344e678ddb3e96ee627501bb40126) | Feb 25 | [The cook has a separate Mark ready action](https://github.com/CodingIsCool666/community-group-ordering/blob/b6ebded30cc344e678ddb3e96ee627501bb40126/src/app/%28staff%29/kitchen/kitchen-client.tsx#L150-L179) |
| 7 | `fba0ae8` | [`82052de`](https://github.com/CodingIsCool666/community-group-ordering/commit/82052dee8470900abe66f6040a5425369606002e) | Mar 1 | [The pickup button depends on payment](https://github.com/CodingIsCool666/community-group-ordering/blob/82052dee8470900abe66f6040a5425369606002e/src/app/%28staff%29/kitchen/kitchen-client.tsx#L153-L179) |
| 8–9 | `124a426` | [`5a75a0c`](https://github.com/CodingIsCool666/community-group-ordering/commit/5a75a0ce306da472d8c2591f152543f34c1805c1) | Sep 14 | [Earlier dish card and quantity controls](https://github.com/CodingIsCool666/community-group-ordering/blob/5a75a0ce306da472d8c2591f152543f34c1805c1/src/components/menu/menu-client.tsx#L152-L226) |
| 8–10 | `40ca242` | [`28e7a84`](https://github.com/CodingIsCool666/community-group-ordering/commit/28e7a843ef8c8618689e3292a129c9e779313bce) | Sep 16 | [Compact dish row and minimum quantity](https://github.com/CodingIsCool666/community-group-ordering/blob/28e7a843ef8c8618689e3292a129c9e779313bce/src/components/menu/menu-client.tsx#L157-L193) |

The October 28 entries are two commits from the same day. The event ID fix came first. The later snapshot shows how checkout used it.

## Why the Ready button disappeared · page 7

A cook can take payment before the customer arrives. [The March kitchen](https://github.com/CodingIsCool666/community-group-ordering/blob/82052dee8470900abe66f6040a5425369606002e/src/app/%28staff%29/kitchen/kitchen-client.tsx#L35-L41) treats older Ready and Preparing orders as pending for display. At handoff, a prepaid order needs only **Picked up**. Otherwise the cook can record payment and pickup together.

## The last bag of dumplings · page 11

The [order service](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/src/lib/orders-service.ts#L270-L301) calls a PostgreSQL function. [Migration 0012](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/supabase/migrations/0012_add_window_item_limits.sql#L187-L246) locks the pickup window before counting sold bags. Two people ordering different fillings in the same window can therefore make each other wait.

| Test | What the database checks |
| --- | --- |
| [Two checkouts, one bag](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/tests/integration/event-inventory.test.mjs#L154-L174) | Two connections compete. One succeeds, the other gets `ITEM_QUANTITY_UNAVAILABLE`. One order remains, stock is zero and the [failed checkout leaves no rows](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/tests/integration/event-inventory.test.mjs#L61-L69). |
| [A repeat order, two bags](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/tests/integration/event-inventory.test.mjs#L186-L196) | Confirming the repeat takes the second bag. Confirming again cannot create a third. |

All 20 scenarios passed in the [December 20, 2026 run](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/tests/integration/results/december-20.tap) and in a [fresh run on the public copy](https://github.com/CodingIsCool666/community-group-ordering/blob/d82cee0b862a1fb630961825e4779f62c02fa070/tests/integration/results/verification.tap). Node counts the parent test as a 21st pass. Both runs used synthetic orders in local PostgreSQL. They test checkout behavior and do not measure community usage.
