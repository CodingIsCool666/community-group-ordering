import { NextResponse } from 'next/server';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';

export const revalidate = 30;

export async function GET() {
  try {
    const menu = await fetchMenuCached();
    return NextResponse.json({ data: getActiveMenu(menu) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load menu';
    console.error('[api/menu] Unable to load menu.', error);
    return NextResponse.json({ data: [], error: message }, { status: 200 });
  }
}
