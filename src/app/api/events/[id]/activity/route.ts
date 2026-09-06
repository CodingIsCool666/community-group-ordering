import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  fetchPublicGroupActivityForEvent,
  GroupActivityEventUnavailableError,
} from '@/lib/group-activity-service';

const eventIdSchema = z.string().uuid();
const CACHE_CONTROL = 'public, s-maxage=15, stale-while-revalidate=30';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsedId = eventIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'Invalid event.' },
      { status: 400 },
    );
  }

  try {
    const activity = await fetchPublicGroupActivityForEvent(parsedId.data);
    return NextResponse.json(
      { data: activity },
      { headers: { 'Cache-Control': CACHE_CONTROL } },
    );
  } catch (error) {
    if (error instanceof GroupActivityEventUnavailableError) {
      return NextResponse.json(
        { error: 'Event is not available.' },
        { status: 404 },
      );
    }

    console.error('[api/activity] Unable to load group activity.', error);
    return NextResponse.json(
      { error: 'Unable to load group activity.' },
      { status: 500 },
    );
  }
}
