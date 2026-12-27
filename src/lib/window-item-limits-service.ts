import { assertAdminSession } from './auth';
import { getSupabaseServiceClient } from './supabaseClient';
import { isMissingColumnError, isSchemaCacheError } from './supabase/utils';
import {
  WINDOW_LIMIT_MIGRATION_MESSAGE,
  readWindowItemLimitPages,
  type WindowItemLimitOverride,
  type WindowLimitItem,
} from './window-item-limits';

type WindowLimitEditorData = {
  items: WindowLimitItem[];
  overrides: WindowItemLimitOverride[];
  error: string | null;
};

export const fetchWindowLimitEditorData = async (): Promise<WindowLimitEditorData> => {
  await assertAdminSession();
  const client = getSupabaseServiceClient();
  try {
    const [itemsResult, overrides] = await Promise.all([
      client.from('menu_items').select('id,name,event_quantity_limit').eq('active', true).order('sort_order')
        .returns<{ id: string; name: string; event_quantity_limit: number | null }[]>(),
      readWindowItemLimitPages(async (offset) => {
        const { data, error } = await client.from('order_event_item_limits')
          .select('event_id,item_id,quantity_limit').order('event_id').order('item_id')
          .range(offset, offset + 499).returns<WindowItemLimitOverride[]>();
        if (error) throw error;
        return data ?? [];
      }),
    ]);
    if (itemsResult.error) throw itemsResult.error;
    return {
      items: (itemsResult.data ?? []).map((item) => ({ id: item.id, name: item.name, defaultLimit: item.event_quantity_limit })),
      overrides,
      error: null,
    };
  } catch (error) {
    console.error('[window limits] editor lookup failed', error);
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
    const missingSchema = isSchemaCacheError(error) || code === '42P01' ||
      isMissingColumnError(error, 'event_quantity_limit');
    return {
      items: [], overrides: [],
      error: missingSchema ? WINDOW_LIMIT_MIGRATION_MESSAGE : 'Unable to load item limits. Refresh the page to try again.',
    };
  }
};
