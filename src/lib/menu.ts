import { unstable_cache } from 'next/cache';
import {
  getSupabaseServerClient,
  getSupabaseServiceClient,
} from './supabaseClient';
import { Database } from './supabase/types';
import { isMissingColumnError, isSchemaCacheError } from './supabase/utils';

export type MenuOptionValue =
  Database['public']['Tables']['item_option_values']['Row'];
export type MenuOption =
  Database['public']['Tables']['item_options']['Row'] & {
    item_option_values?: MenuOptionValue[];
    values?: MenuOptionValue[];
  };
export type MenuItem =
  Omit<Database['public']['Tables']['menu_items']['Row'], 'event_quantity_limit'> & {
    item_options?: MenuOption[];
    options?: MenuOption[];
  };
export type MenuCategory =
  Database['public']['Tables']['menu_categories']['Row'] & {
    menu_items?: MenuItem[];
    items?: MenuItem[];
  };

const MENU_SELECT = `
      id,
      name,
      sort_order,
      menu_items (
        id,
        name,
        nickname,
        description,
        price_cents,
        sku,
        image_url,
        active,
        sort_order,
        item_options (
          id,
          name,
          type,
          required,
          item_option_values (
            id,
            label,
            price_delta_cents,
            sort_order
          )
        )
      )
    `;

const MENU_SELECT_FALLBACK = `
      id,
      name,
      sort_order,
      menu_items (
        id,
        name,
        description,
        price_cents,
        sku,
        image_url,
        active,
        sort_order,
        item_options (
          id,
          name,
          type,
          required,
          item_option_values (
            id,
            label,
            price_delta_cents,
            sort_order
          )
        )
      )
    `;

type SupabaseClient =
  | Awaited<ReturnType<typeof getSupabaseServerClient>>
  | ReturnType<typeof getSupabaseServiceClient>;

const fetchMenuWithClient = async (supabase: SupabaseClient) => {
  const runQuery = (selectSql: string) =>
    supabase
      .from('menu_categories')
      .select(selectSql)
      .order('sort_order', { ascending: true })
      .order('sort_order', { ascending: true, referencedTable: 'menu_items' })
      .order('sort_order', {
        ascending: true,
        referencedTable: 'menu_items.item_options',
      })
      .order('sort_order', {
        ascending: true,
        referencedTable: 'menu_items.item_options.item_option_values',
      });

  const { data, error } = await runQuery(MENU_SELECT);

  if (!error) {
    return (data ?? []) as MenuCategory[];
  }

  if (isMissingColumnError(error, 'nickname')) {
    const { data: fallbackData, error: fallbackError } = await runQuery(
      MENU_SELECT_FALLBACK,
    );
    if (fallbackError) {
      if (isSchemaCacheError(fallbackError)) return [];
      throw fallbackError;
    }

    return ((fallbackData ?? []) as MenuCategory[]).map((category) => ({
      ...category,
      menu_items: (category.menu_items ?? []).map((item) => ({
        ...item,
        nickname: null,
      })),
    }));
  }

  if (isSchemaCacheError(error)) return [];
  throw error;
};

export const fetchMenu = async () => {
  const supabase = await getSupabaseServerClient();
  return fetchMenuWithClient(supabase);
};

const fetchMenuWithService = async () => {
  const supabase = getSupabaseServiceClient();
  return fetchMenuWithClient(supabase);
};

export const fetchMenuCached = unstable_cache(
  fetchMenuWithService,
  ['public-menu'],
  { revalidate: 120 },
);

export const getActiveMenu = (categories: MenuCategory[]) =>
  categories
    .map((category) => ({
      ...category,
      items: (category.menu_items ?? category.items ?? [])
        .filter((item) => item.active)
        .map((item) => ({
          ...item,
          options:
            item.item_options?.map((option) => ({
              ...option,
              values: option.item_option_values ?? [],
            })) ?? [],
        })),
    }))
    .filter((category) => category.items.length > 0);

