'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { assertAdminSession } from '@/lib/auth';
import { translateServer } from '@/lib/i18n/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { isSchemaCacheError } from '@/lib/supabase/utils';
import { INVALID_WINDOW_LIMIT_MESSAGE, WINDOW_LIMIT_MIGRATION_MESSAGE, parseWindowItemLimits } from '@/lib/window-item-limits';

export type ItemLimitActionState = { error?: string; success?: boolean };

export async function saveWindowItemLimits(
  _previous: ItemLimitActionState,
  formData: FormData,
): Promise<ItemLimitActionState> {
  await assertAdminSession();
  const eventId = z.string().uuid().safeParse(formData.get('event_id'));
  const limits = parseWindowItemLimits(formData.get('limits'));
  if (!eventId.success || !limits) {
    return { error: await translateServer(INVALID_WINDOW_LIMIT_MESSAGE) };
  }
  const client = getSupabaseServiceClient();
  const { error } = await client.rpc('set_event_item_limits', { p_event_id: eventId.data, p_limits: limits } as never);
  if (error) {
    console.error('[window limits] save failed', error);
    const message = isSchemaCacheError(error) || ['PGRST202', '42883', '42P01'].includes(error.code)
      ? WINDOW_LIMIT_MIGRATION_MESSAGE
      : error.message === 'INVALID_EVENT_ITEM_LIMITS' ? INVALID_WINDOW_LIMIT_MESSAGE
      : error.message === 'EVENT_UNAVAILABLE' ? 'This ordering window is no longer available. Refresh the page.'
      : 'Unable to save item limits. Please try again.';
    return { error: await translateServer(message) };
  }
  revalidatePath('/admin/events');
  revalidatePath('/admin/admin/events');
  revalidatePath('/menu');
  revalidatePath('/checkout');
  return { success: true };
}
