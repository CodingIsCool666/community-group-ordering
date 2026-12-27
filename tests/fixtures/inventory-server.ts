import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export const EVENT_ID = '00000000-0000-4000-8000-000000000222';
export const SECOND_EVENT_ID = '00000000-0000-4000-8000-000000000223';
export const SOLD_OUT_ID = '00000000-0000-4000-8000-000000000444';
export const LIMITED_ID = '00000000-0000-4000-8000-000000000445';
export const UNLIMITED_ID = '00000000-0000-4000-8000-000000000446';
export const CATEGORY_ID = '00000000-0000-4000-8000-000000000555';
const created = '2026-01-01T00:00:00Z';
const optionId = '00000000-0000-4000-8000-000000000666';
const items = [
  { id: SOLD_OUT_ID, name: 'Pork dumplings 豬肉水餃', event_quantity_limit: 20, description: 'Handmade pork dumplings with fresh herbs.' },
  { id: LIMITED_ID, name: 'Cabbage dumplings 高麗菜水餃', event_quantity_limit: 20, description: 'Crisp cabbage and pork wrapped by hand.' },
  { id: UNLIMITED_ID, name: 'Vegetable buns 蔬菜包', event_quantity_limit: null, description: 'Soft steamed buns with vegetables. Choose your sauce.' },
].map((item, index) => ({
  category_id: CATEGORY_ID, price_cents: 1000, nickname: null, sku: null,
  image_url: index === 0 ? '/globe.svg' : null,
  active: true, sort_order: index, created_at: created,
  item_options: index === 2 ? [{
    id: optionId, item_id: item.id, name: 'Sauce', type: 'SINGLE', required: true, sort_order: 0, created_at: created,
    item_option_values: [{
      id: '00000000-0000-4000-8000-000000000777', option_id: optionId,
      label: 'Chili', price_delta_cents: 50, sort_order: 0, created_at: created,
    }],
  }] : [], ...item,
}));
export const inventoryMenu = [{
  id: CATEGORY_ID, name: 'Dumplings 水餃', sort_order: 0, created_at: created, menu_items: items,
}, ...['Sides 小菜', 'Bakery 糕點'].map((name, index) => ({
  id: `00000000-0000-4000-8000-00000000055${index + 6}`, name, sort_order: index + 1, created_at: created,
  menu_items: [{ ...items[1], id: `00000000-0000-4000-8000-00000000044${index + 7}`,
    category_id: `00000000-0000-4000-8000-00000000055${index + 6}`,
    name: index ? 'Red bean cake 紅豆糕' : 'Cucumber salad 涼拌小黃瓜', event_quantity_limit: null }],
}))];

type WindowItemLimit = { event_id: string; item_id: string; quantity_limit: number | null };

// Data stays in this process. Checkout simulation requires an explicit test opt-in;
// unexpected writes are rejected. Nothing connects to a real database.
export async function startInventoryFixtureServer(port = 0) {
  let menu = structuredClone(inventoryMenu);
  let windowItemLimits: WindowItemLimit[] = [];
  let checkoutMode = 'reject';
  let checkoutPayload: unknown = null;
  const rejectedWrites: string[] = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    res.setHeader('Content-Type', 'application/json');
    const events = [EVENT_ID, SECOND_EVENT_ID].map((id, index) => ({
      id, name: index ? 'Sunday pickup' : 'Saturday pickup', status: 'OPEN',
      start_at: new Date(Date.now() - 86400000).toISOString(),
      end_at: new Date(Date.now() + 86400000).toISOString(),
      pickup_start: new Date(Date.now() + 90000000).toISOString(),
      pickup_end: new Date(Date.now() + 93600000).toISOString(),
      pickup_location: 'Fixture community kitchen', created_at: created,
    }));
    let rawBody = '';
    for await (const chunk of req) rawBody += chunk;
    const body = rawBody ? JSON.parse(rawBody) : {};
    if (req.method === 'POST' && url.pathname === '/fixture/checkout') {
      if (!['reject', 'success', 'stock-conflict'].includes(body.mode)) {
        res.statusCode = 400; res.end('{}'); return;
      }
      checkoutMode = body.mode;
      checkoutPayload = null;
      res.end('{}'); return;
    }
    if (req.method === 'POST' && url.pathname.endsWith('/rpc/admin_event_item_totals')) {
      res.end(JSON.stringify([{
        event_id: EVENT_ID, event_name: events[0].name, item_name: items[0].name, qty: 20, total_cents: 20000,
      }]));
      return;
    }
    if (req.method === 'POST' && url.pathname.endsWith('/rpc/create_order_with_inventory') && checkoutMode !== 'reject') {
      checkoutPayload = body;
      if (checkoutMode === 'stock-conflict') {
        res.statusCode = 400;
        res.end(JSON.stringify({ code: 'P0001', message: 'ITEM_QUANTITY_UNAVAILABLE', details: LIMITED_ID }));
      } else {
        res.end(JSON.stringify({ order_id: body.p_order.id, pickup_code: '901' }));
      }
      return;
    }
    if (req.method === 'PATCH' && url.pathname.endsWith('/order_events')) {
      res.end('[]'); return;
    }
    if (req.method === 'POST' && url.pathname.endsWith('/rpc/set_event_item_limits')) {
      const changes = body.p_limits as { item_id: string; mode: string; quantity_limit: number | null }[];
      const knownItems = new Set(menu.flatMap((category) => category.menu_items.map((item) => item.id)));
      const valid = [EVENT_ID, SECOND_EVENT_ID].includes(body.p_event_id) && Array.isArray(changes) && changes.every((change) =>
        knownItems.has(change.item_id) && ['default', 'custom', 'unlimited'].includes(change.mode) &&
        (change.mode !== 'custom' || (Number.isInteger(change.quantity_limit) && change.quantity_limit! >= 0)));
      if (!valid) {
        res.statusCode = 400; res.end(JSON.stringify({ message: 'Invalid window item limits.' })); return;
      }
      windowItemLimits = changes.reduce((rows, change) => {
        const others = rows.filter((row) => row.event_id !== body.p_event_id || row.item_id !== change.item_id);
        return change.mode === 'default' ? others : [...others, {
          event_id: body.p_event_id, item_id: change.item_id,
          quantity_limit: change.mode === 'unlimited' ? null : change.quantity_limit,
        }];
      }, windowItemLimits);
      res.end('{}'); return;
    }
    if (req.method === 'POST' && url.pathname.endsWith('/rpc/event_item_availability')) {
      const eventId = Object.values(body).includes(SECOND_EVENT_ID) ? SECOND_EVENT_ID : EVENT_ID;
      res.end(JSON.stringify(menu.flatMap((category) => category.menu_items).map((item) => {
        const override = windowItemLimits.find((row) => row.event_id === eventId && row.item_id === item.id);
        const effectiveLimit = override ? override.quantity_limit : item.event_quantity_limit;
        const ordered = eventId === SECOND_EVENT_ID ? 0 : item.id === SOLD_OUT_ID ? 20 : item.id === LIMITED_ID ? 18 : 0;
        return { item_id: item.id, available_quantity: effectiveLimit === null ? null : Math.max(effectiveLimit - ordered, 0) };
      })));
      return;
    }
    if (req.method === 'PATCH' && url.pathname.endsWith('/menu_items')) {
      menu = menu.map((category) => ({ ...category, menu_items: category.menu_items.map((item) =>
        `eq.${item.id}` === url.searchParams.get('id') ? { ...item, ...body } : item) }));
      res.end('[]'); return;
    }
    if (req.method !== 'GET') {
      rejectedWrites.push(`${req.method} ${url.pathname}`);
      res.statusCode = 409;
      res.end(JSON.stringify({ message: 'TEST_WRITE_BOUNDARY' })); return;
    }
    let result: unknown = [];
    if (url.pathname === '/fixture/checkout') result = checkoutPayload;
    if (url.pathname === '/fixture/rejected-writes') result = rejectedWrites;
    if (url.pathname.endsWith('/menu_categories')) result = menu;
    if (url.pathname.endsWith('/order_event_item_limits')) {
      const eventFilter = url.searchParams.get('event_id');
      const matching = windowItemLimits.filter((row) => !eventFilter || eventFilter === `eq.${row.event_id}` ||
        (eventFilter.startsWith('in.(') && eventFilter.slice(4, -1).split(',').includes(row.event_id)))
        .sort((left, right) => left.event_id.localeCompare(right.event_id) || left.item_id.localeCompare(right.item_id));
      const offset = Math.max(0, Number(url.searchParams.get('offset') ?? 0));
      const limit = url.searchParams.has('limit') ? Math.max(0, Number(url.searchParams.get('limit'))) : matching.length;
      // Deliberately return one override per page to exercise configured server
      // row caps that are lower than the application's requested page size.
      result = matching.slice(offset, offset + Math.min(limit, 1));
    }
    if (url.pathname.endsWith('/menu_items')) {
      const allItems = menu.flatMap((category) => category.menu_items);
      const filter = url.searchParams.get('id');
      const selected = allItems.filter((item) => !filter || filter === `eq.${item.id}` ||
        (filter.startsWith('in.(') && filter.slice(4, -1).split(',').includes(item.id)));
      result = req.headers.accept?.includes('object+json') ? selected[0] ?? null : selected;
    }
    if (url.pathname.endsWith('/order_events')) {
      const id = url.searchParams.get('id');
      const status = url.searchParams.get('status');
      const upcoming = url.searchParams.get('or')?.includes('status.eq.UPCOMING');
      const selected = events.filter((event) =>
        (!id || id === `eq.${event.id}`) && (!status || status === `eq.${event.status}`) &&
        (!upcoming || event.status === 'UPCOMING' || Date.parse(event.start_at) > Date.now()));
      result = req.headers.accept?.includes('object+json') ? selected[0] ?? null : selected;
    }
    res.end(JSON.stringify(result));
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { server, rejectedWrites, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/fixtures/inventory-server.ts')) {
  void startInventoryFixtureServer(4411).then(({ url }) => console.log(`Inventory fixture: ${url}`));
}
