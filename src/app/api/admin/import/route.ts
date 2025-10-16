import { NextResponse } from 'next/server';
import { importMenu, parseMenu, type MenuImportFormat } from '@/lib/menu-import';
import { verifyAdminPasscode } from '@/lib/auth';

export async function POST(request: Request) {
  const passcode =
    request.headers.get('x-admin-passcode') ??
    request.headers.get('admin-passcode');
  if (!passcode || !verifyAdminPasscode(passcode)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const format = (formData.get('format') ?? 'yaml').toString() as MenuImportFormat;

  let contents = formData.get('contents');
  if (contents instanceof File) {
    contents = await contents.text();
  } else if (contents == null || contents === '') {
    const file = formData.get('file');
    if (file instanceof File) {
      contents = await file.text();
    }
  }

  const payloadString = typeof contents === 'string' ? contents : '';
  if (!payloadString.trim()) {
    return NextResponse.json({ error: 'Missing menu payload' }, { status: 400 });
  }

  try {
    const parsed = parseMenu(payloadString, format);
    const { diff } = await importMenu(parsed, format);
    return NextResponse.json({ success: true, summary: diff });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to import menu.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
