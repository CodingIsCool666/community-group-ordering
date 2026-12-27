import { NextResponse } from 'next/server';
import {
  fetchOrdersForEvent,
  fetchMenuItemNicknamesForOrders,
  summarizeOrders,
} from '@/lib/orders-service';
import { isAdminSession, verifyAdminPasscode } from '@/lib/auth';

export async function GET(request: Request) {
  const passcode =
    request.headers.get('x-admin-passcode') ??
    request.headers.get('admin-passcode');
  const hasSession = await isAdminSession();
  if (!(passcode && verifyAdminPasscode(passcode)) && !hasSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get('event_id');
  if (!eventId) {
    return NextResponse.json(
      { error: 'event_id is required' },
      { status: 400 },
    );
  }
  try {
    const orders = await fetchOrdersForEvent(eventId);
    const aggregates = summarizeOrders(orders);
    const itemNicknames = await fetchMenuItemNicknamesForOrders(orders);
    return NextResponse.json({ data: { orders, aggregates, itemNicknames } });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load orders.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
