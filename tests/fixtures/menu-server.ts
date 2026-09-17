import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { MenuOption } from '@/lib/menu';

export const EVENT_ID = '00000000-0000-4000-8000-000000000222';
export const ORDER_ID = '00000000-0000-4000-8000-000000000111';
export const TOKEN = '00000000-0000-4000-8000-000000000333';
export const ITEM_ID = '00000000-0000-4000-8000-000000000444';
const categoryId = '00000000-0000-4000-8000-000000000555';
export const fixtureItems = [
  { id: ITEM_ID, name: '鮮肉包 Pork buns', min_quantity: 4, description: '手工製作，鬆軟外皮搭配鮮美肉餡。 Freshly steamed, handmade pork buns.' },
  { id: '00000000-0000-4000-8000-000000000445', name: '榨菜肉絲', min_quantity: null, description: null },
  { id: '00000000-0000-4000-8000-000000000446', name: '酸菜筍絲', min_quantity: null, description: '傳統家鄉味酸菜筍絲，筍絲來自台灣，物料有限售完為止。' },
  { id: '00000000-0000-4000-8000-000000000447', name: 'Party dumplings', min_quantity: 24, description: 'A sharing platter for the whole group.' },
].map((item, index) => ({
  category_id: categoryId, price_cents: 1000, sku: null, image_url: null,
  active: true, sort_order: index, created_at: '2026-01-01T00:00:00Z', item_options: [] as MenuOption[], ...item,
}));
fixtureItems[3].item_options = [{
  id: '00000000-0000-4000-8000-000000000666', item_id: fixtureItems[3].id,
  name: 'Filling', type: 'SINGLE', required: true, sort_order: 0, created_at: '2026-01-01T00:00:00Z',
  item_option_values: [{
    id: '00000000-0000-4000-8000-000000000777', option_id: '00000000-0000-4000-8000-000000000666',
    label: 'Pork', price_delta_cents: 50, sort_order: 0, created_at: '2026-01-01T00:00:00Z',
  }],
}];
export const fixtureMenu = [{
  id: categoryId, name: '招牌餐點 · House favorites', sort_order: 0,
  created_at: '2026-01-01T00:00:00Z', menu_items: fixtureItems,
}, ...['素食菜單 · Vegetarian', '糕點 · Bakery'].map((name, index) => ({
  id: `category-${index}`, name, sort_order: index + 1, created_at: '2026-01-01T00:00:00Z',
  menu_items: [{ ...fixtureItems[1], id: `extra-${index}`, name: index ? '紅豆麻糬' : '清炒時蔬' }],
}))];

// Local-only stand-in: no credentials, real orders, emails, or database writes.
export async function startMenuFixtureServer(port = 0, allowMenuWrites = false) {
  const writes: string[] = [];
  const menu = structuredClone(fixtureMenu);
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    res.setHeader('Content-Type', 'application/json');
    const event = {
      id: EVENT_ID, name: 'Weekend pickup', status: 'OPEN',
      start_at: new Date(Date.now() - 86400000).toISOString(),
      end_at: new Date(Date.now() + 86400000).toISOString(),
      pickup_start: new Date(Date.now() + 90000000).toISOString(),
      pickup_end: new Date(Date.now() + 93600000).toISOString(),
      pickup_location: 'Community kitchen', created_at: '2026-01-01T00:00:00Z',
    };
    if (req.method === 'PATCH' && url.pathname.endsWith('/order_events')) {
      res.end('[]');
      return;
    }
    if (allowMenuWrites && req.method === 'PATCH' && url.pathname.endsWith('/menu_items')) {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        const update = JSON.parse(body);
        const item = menu.flatMap((category) => category.menu_items)
          .find((entry) => `eq.${entry.id}` === url.searchParams.get('id'));
        if (item) Object.assign(item, update);
        res.end('[]');
      });
      return;
    }
    if (req.method !== 'GET') {
      writes.push(`${req.method} ${url.pathname}`);
      res.statusCode = 409;
      res.end(JSON.stringify({ message: 'TEST_WRITE_BOUNDARY' }));
      return;
    }
    let body: unknown = [];
    if (url.pathname.endsWith('/menu_categories')) body = menu;
    if (url.pathname.endsWith('/menu_items')) body = menu.flatMap((category) => category.menu_items);
    if (url.pathname.endsWith('/order_events')) {
      body = req.headers.accept?.includes('object+json') ? event : [event];
    }
    if (url.pathname.endsWith('/orders') && url.searchParams.has('cancel_token')) {
      body = {
        id: ORDER_ID, event_id: EVENT_ID, pickup_code: '007', status: 'PENDING',
        customer_name: 'Test User', customer_email: 'test@example.com',
        event, order_items: [], total_cents: 4000,
      };
    }
    res.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { server, writes, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/fixtures/menu-server.ts')) {
  void startMenuFixtureServer(4401, true).then(({ url }) => console.log(`Menu fixture: ${url}`));
}
