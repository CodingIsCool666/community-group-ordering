import { NextResponse } from 'next/server';
import { updateOrderStatus } from '@/lib/orders-service';
import { isAdminSession, verifyAdminPasscode } from '@/lib/auth';
import { z } from 'zod';
import { EventUnavailableError, ItemQuantityUnavailableError } from '@/lib/inventory-errors';

const allowedStatuses = ['PENDING', 'READY', 'PICKED_UP', 'PAID', 'CANCELLED'] as const;
type AllowedStatus = (typeof allowedStatuses)[number];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const hasSession = await isAdminSession();
  const passcode =
    request.headers.get('x-admin-passcode') ??
    request.headers.get('admin-passcode');
  const passcodeValid = passcode ? verifyAdminPasscode(passcode) : false;

  if (!hasSession && !passcodeValid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 });
  }
  let body: { status?: unknown; paid?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const status = body?.status;
  const paid = body?.paid;
  const statusProvided = typeof status === 'string';
  const paidProvided = typeof paid === 'boolean';

  if (!statusProvided && !paidProvided) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  if (statusProvided && !allowedStatuses.includes(status as AllowedStatus)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  try {
    const normalizedStatus = statusProvided ? (status as AllowedStatus) : undefined;
    await updateOrderStatus(id, {
      status: normalizedStatus,
      paid: paidProvided ? paid : undefined,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ItemQuantityUnavailableError || error instanceof EventUnavailableError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409 },
      );
    }
    const message =
      error instanceof Error ? error.message : 'Unable to update status.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

