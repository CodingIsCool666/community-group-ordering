import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchItemAvailabilityForEvent } from '@/lib/item-availability-service';
import { EventUnavailableError } from '@/lib/inventory-errors';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid event ID.' }, { status: 400, headers });
  }

  try {
    const data = await fetchItemAvailabilityForEvent(id);
    return NextResponse.json({ data }, { headers });
  } catch (error) {
    if (error instanceof EventUnavailableError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409, headers },
      );
    }
    console.error('[inventory] availability request failed', error);
    return NextResponse.json(
      { error: 'Unable to check item availability. Please try again.' },
      { status: 503, headers },
    );
  }
}
