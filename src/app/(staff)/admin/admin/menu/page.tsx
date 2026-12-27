import { assertAdminSession } from '@/lib/auth';
import Link from 'next/link';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { isMissingColumnError, isSchemaCacheError } from '@/lib/supabase/utils';
import { MenuCategoryEditor, NewCategoryForm } from './menu-builder';
import type { MenuCategoryRecord } from './types';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

const MENU_CATEGORY_SELECT_WITH_NICKNAME = `
      id,
      name,
      sort_order,
      menu_items (
        id,
        category_id,
        name,
        nickname,
        description,
        price_cents,
        active,
        sku,
        sort_order,
        image_url,
        event_quantity_limit
      )
    `;

const MENU_CATEGORY_SELECT_FALLBACK = `
      id,
      name,
      sort_order,
      menu_items (
        id,
        category_id,
        name,
        description,
        price_cents,
        active,
        sku,
        sort_order,
        image_url,
        event_quantity_limit
      )
    `;

const isMissingMenuItemColumn = (
  error: { code?: string; message?: string },
  column: string,
) =>
  isMissingColumnError(error, column) ||
  (error.code === 'PGRST204' && Boolean(error.message?.includes(column)));

const fetchMenuCategories = async () => {
  const supabase = getSupabaseServiceClient();
  const runQuery = (selectSql: string) =>
    supabase
      .from('menu_categories')
      .select(selectSql)
      .order('sort_order', { ascending: true })
      .order('sort_order', { ascending: true, referencedTable: 'menu_items' });

  const { data, error } = await runQuery(MENU_CATEGORY_SELECT_WITH_NICKNAME);

  if (!error) {
    return {
      categories: (data ?? []) as MenuCategoryRecord[],
      schemaMissing: false as const,
      quantityLimitMissing: false,
    };
  }

  if (isMissingMenuItemColumn(error, 'nickname')) {
    const { data: fallbackData, error: fallbackError } = await runQuery(
      MENU_CATEGORY_SELECT_FALLBACK,
    );

    if (fallbackError) {
      if (isMissingMenuItemColumn(fallbackError, 'event_quantity_limit')) {
        return { categories: [], schemaMissing: true as const, quantityLimitMissing: true };
      }
      if (isSchemaCacheError(fallbackError)) {
        return { categories: [], schemaMissing: true as const, quantityLimitMissing: false };
      }
      throw fallbackError;
    }

    const categories = ((fallbackData ?? []) as Array<Record<string, unknown>>).map(
      (category) => ({
        ...category,
        menu_items: ((category.menu_items as Array<Record<string, unknown>> | null) ?? [])
          .map((item) => ({
            ...item,
            nickname: null,
          })),
      }),
    ) as MenuCategoryRecord[];

    return {
      categories,
      schemaMissing: false as const,
      quantityLimitMissing: false,
    };
  }

  if (isMissingMenuItemColumn(error, 'event_quantity_limit')) {
    return { categories: [], schemaMissing: true as const, quantityLimitMissing: true };
  }

  if (isSchemaCacheError(error)) {
    return { categories: [], schemaMissing: true as const, quantityLimitMissing: false };
  }

  throw error;
};

export default async function AdminMenuPage() {
  await assertAdminSession();
  const [{ categories, schemaMissing, quantityLimitMissing }, locale] = await Promise.all([
    fetchMenuCategories(),
    getRequestLocale(),
  ]);
  const t = createTranslator(locale);

  if (schemaMissing) {
    return (
      <div className="space-y-6">
        <header className="card space-y-2">
          <p className="text-sm font-semibold text-[var(--primary)]">
            {t('Menu builder')}
          </p>
          <h1 className="text-3xl font-bold text-slate-900">{t('Set up your menu')}</h1>
          <p className="text-sm text-slate-600">
            {t(
              quantityLimitMissing
                ? 'Quantity limits are not set up yet. Run the latest database migration before editing the menu.'
                : 'Supabase tables are not initialised yet. Run the SQL migration before creating menu categories and dishes.',
            )}
          </p>
        </header>
      </div>
    );
  }

  const totalItems = categories.reduce(
    (count, category) => count + (category.menu_items?.length ?? 0),
    0,
  );
  const activeItems = categories.reduce(
    (count, category) =>
      count + (category.menu_items?.filter((item) => item.active).length ?? 0),
    0,
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">{t('Menu builder')}</h1>
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
            <div className="flex items-baseline gap-1.5">
              <dt>{t('Categories')}</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">{categories.length}</dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt>{t('Active dishes')}</dt>
              <dd className="font-semibold text-emerald-700 tabular-nums">{activeItems}</dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt>{t('Total dishes')}</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">{totalItems}</dd>
            </div>
          </dl>
        </div>
        <Link href="/admin/events" className="btn btn-ghost rounded-2xl text-sm sm:rounded-full">
          <SlidersHorizontal size={17} className="shrink-0" aria-hidden />
          {t('Manage item limits for each ordering window')}
          <ArrowRight size={16} className="shrink-0 text-slate-500" aria-hidden />
        </Link>
      </header>

      <NewCategoryForm />

      <div className="space-y-6">
        {categories.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
            {t('No categories yet. Start by adding a category above to build your menu.')}
          </div>
        )}
        {categories.map((category) => (
          <MenuCategoryEditor key={category.id} category={category} />
        ))}
      </div>
    </div>
  );
}
