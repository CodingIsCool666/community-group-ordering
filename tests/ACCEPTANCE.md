# Acceptance Checklist

1. Import `/data/menu.yaml` via the admin importer and confirm counts match the preview summary. Repeat with `/data/menu.csv`.
2. Create a “Friday Lunch” event set to OPEN with pickup between 11:30 and 12:15 in the admin Events page.
3. Place two customer orders with different modifier selections. Verify subtotal, tax, and total values and ensure the order status starts as `PENDING`.
4. Open the kitchen dashboard, confirm realtime updates for the two orders, advance each through Preparing → Ready → Picked up, and verify aggregate item/option totals update.
5. Use the Menu page in admin to toggle one item inactive and confirm it disappears from the public `/menu`.
6. Re-import the menu after adding a new option to an item and confirm the change appears on `/menu` without code changes.
