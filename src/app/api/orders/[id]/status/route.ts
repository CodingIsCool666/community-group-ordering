import { NextResponse } from 'next/server';
import { updateOrderStatus } from '@/lib/orders-service';
import { isAdminSession, verifyAdminPasscode } from '@/lib/auth';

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
  const body = await request.json();
  const status = body?.status;
  if (!['PENDING', 'READY', 'PICKED_UP', 'CANCELLED'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  try {
    await updateOrderStatus(id, status);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to update status.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

