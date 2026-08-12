import Link from 'next/link';
import { assertAdminSession } from '@/lib/auth';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { isSchemaCacheError } from '@/lib/supabase/utils';
import { buttonClasses } from '@/components/ui';
import { MenuCategoryEditor, NewCategoryForm } from './menu-builder';
import type { MenuCategoryRecord } from './types';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

const fetchMenuCategories = async () => {
  try {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('menu_categories')
      .select(
        `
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
      `,
      )
      .order('sort_order', { ascending: true })
      .order('sort_order', { ascending: true, referencedTable: 'menu_items' });

    if (error) {
      if (isSchemaCacheError(error)) {
        return {
          categories: [],
          schemaMissing: true as const,
          loadError: null,
        };
      }
      throw error;
    }

    return {
      categories: (data ?? []) as MenuCategoryRecord[],
      schemaMissing: false as const,
      loadError: null,
    };
  } catch (error) {
    console.error('[admin-menu] Unable to load menu categories.', error);
    return {
      categories: [],
      schemaMissing: false as const,
      loadError:
        error instanceof Error
          ? error.message
          : 'Unable to load the menu editor.',
    };
  }
};

export default async function AdminMenuPage() {
  await assertAdminSession();
  const [{ categories, schemaMissing, loadError }, locale] = await Promise.all([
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

  if (loadError) {
    return (
      <div className="space-y-6">
        <header className="space-y-2 rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Menu builder')}
          </p>
          <h1 className="text-3xl font-bold text-slate-900">
            {t('Unable to load menu editor')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('The menu editor could not reach Supabase right now. Please refresh and try again.')}
          </p>
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {loadError}
          </p>
          <a
            href="/admin/menu"
            className="inline-flex rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-white"
          >
            {t('Try again')}
          </a>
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
        <Link
          href="/menu"
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({
            variant: 'primary',
            size: 'md',
            className: 'mt-5 w-full justify-center sm:w-auto',
          })}
        >
          {t('Preview menu')}
        </Link>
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
