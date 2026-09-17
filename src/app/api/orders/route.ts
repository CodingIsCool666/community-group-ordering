import { NextResponse } from 'next/server';
import { createOrder, fetchOrdersForEvent } from '@/lib/orders-service';
import { isAdminSession, verifyAdminPasscode } from '@/lib/auth';
import { MinimumQuantityError } from '@/lib/minimum-quantity';

const adminAuthorized = async (request: Request) => {
  if (await isAdminSession()) return true;
  const passcode =
    request.headers.get('x-admin-passcode') ??
    request.headers.get('admin-passcode');
  if (!passcode) return false;
  return verifyAdminPasscode(passcode);
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await createOrder(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof MinimumQuantityError) {
      return NextResponse.json(
        { error: error.message, errorKey: error.errorKey, errorParams: error.errorParams },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : 'Unable to submit order.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET(request: Request) {
  if (!(await adminAuthorized(request))) {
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
    return NextResponse.json({ data: orders });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load orders.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
