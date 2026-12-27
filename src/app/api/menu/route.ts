import { NextResponse } from 'next/server';
import { fetchMenu, getActiveMenu } from '@/lib/menu';

export const revalidate = 30;

export async function GET() {
  try {
    const menu = await fetchMenu();
    return NextResponse.json({ data: getActiveMenu(menu) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load menu';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
