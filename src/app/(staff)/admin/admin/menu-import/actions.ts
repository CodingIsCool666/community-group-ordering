'use server';

import { revalidatePath } from 'next/cache';
import { parseMenu, importMenu, type MenuImportFormat } from '@/lib/menu-import';
import { assertAdminSession } from '@/lib/auth';
import { translateServer } from '@/lib/i18n/server';

export type MenuImportState = {
  success?: boolean;
  summary?: {
    categories: {
      created: number;
      updated: number;
      removed: number;
    };
    items: {
      created: number;
      updated: number;
      removed: number;
    };
    options: {
      created: number;
      updated: number;
      removed: number;
    };
    values: {
      created: number;
      updated: number;
      removed: number;
    };
  };
  error?: string;
};

export const importMenuAction = async (
  _prev: MenuImportState,
  formData: FormData,
): Promise<MenuImportState> => {
  await assertAdminSession();

  const format = String(formData.get('format') ?? 'yaml').toLowerCase() as MenuImportFormat;
  const textInput = formData.get('contents');
  const fileInput = formData.get('file');

  let contents = '';

  if (fileInput instanceof File && fileInput.size > 0) {
    contents = await fileInput.text();
  } else if (typeof textInput === 'string') {
    contents = textInput;
  }

  if (!contents.trim()) {
    return { error: await translateServer('Provide a CSV, YAML, or JSON menu.') };
  }

  try {
    const parsed = parseMenu(contents, format);
    const { diff } = await importMenu(parsed, format);
    revalidatePath('/menu');
    revalidatePath('/checkout');
    revalidatePath('/events');
    return { success: true, summary: diff };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : await translateServer('Unable to import menu.');
    return { error: message };
  }
};
