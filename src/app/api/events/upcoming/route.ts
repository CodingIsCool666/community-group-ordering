import { NextResponse } from 'next/server';
import { fetchUpcomingEvents } from '@/lib/events';

export const revalidate = 120;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get('limit');
  const parsed = Number.parseInt(limitParam ?? '', 10);
  const limit = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 50) : 6;
  try {
    const events = await fetchUpcomingEvents(limit);
    return NextResponse.json({ data: events });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load events';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
