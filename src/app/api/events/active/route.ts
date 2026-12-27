import { NextResponse } from 'next/server';
import { fetchOpenEvents } from '@/lib/events';

export const revalidate = 15;

export async function GET() {
  try {
    const events = await fetchOpenEvents();
    return NextResponse.json({ data: events });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load events';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
