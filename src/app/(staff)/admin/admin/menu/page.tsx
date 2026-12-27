import { assertAdminSession } from '@/lib/auth';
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
        image_url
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
        image_url
      )
    `;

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
    };
  }

  if (isMissingColumnError(error, 'nickname')) {
    const { data: fallbackData, error: fallbackError } = await runQuery(
      MENU_CATEGORY_SELECT_FALLBACK,
    );

    if (fallbackError) {
      if (isSchemaCacheError(fallbackError)) {
        return { categories: [], schemaMissing: true as const };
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
    };
  }

  if (isSchemaCacheError(error)) {
    return { categories: [], schemaMissing: true as const };
  }

  throw error;
};

export default async function AdminMenuPage() {
  await assertAdminSession();
  const [{ categories, schemaMissing }, locale] = await Promise.all([
    fetchMenuCategories(),
    getRequestLocale(),
  ]);
  const t = createTranslator(locale);

  if (schemaMissing) {
    return (
      <div className="space-y-6">
        <header className="space-y-2 rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Menu builder')}
          </p>
          <h1 className="text-3xl font-bold text-slate-900">{t('Set up your menu')}</h1>
          <p className="text-sm text-slate-600">
            {t(
              'Supabase tables are not initialised yet. Run the SQL migration before creating menu categories and dishes.',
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
    <div className="space-y-8">
      <header className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Menu builder')}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          {t('Craft your menu right in the admin console')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t(
            'Add categories, upload appetising photos, and edit dishes any time. Every change here flows straight to the customer ordering experience.',
          )}
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Categories')}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{categories.length}</p>
            <p className="text-xs text-slate-500">
              {t('Group dishes the way guests expect to read them.')}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Active dishes')}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{activeItems}</p>
            <p className="text-xs text-slate-500">
              {t('Visible on the public menu right now.')}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Total dishes')}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{totalItems}</p>
            <p className="text-xs text-slate-500">
              {t('Keep dormant dishes hidden until you need them.')}
            </p>
          </div>
        </div>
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
