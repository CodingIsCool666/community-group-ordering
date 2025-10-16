import type { Metadata } from 'next';
import MenuImportForm from './menu-import-form';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Menu Import | Gather Kitchen',
};

export default async function MenuImportPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <span>{t('Menu import')}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {t('Update the live menu in seconds')}
        </h1>
        <p className="max-w-2xl text-base text-slate-600">
          {t(
            'Upload a CSV, YAML, or JSON file to replace the current menu. Re-import anytime—existing menu sections, items, and modifiers are replaced atomically.',
          )}
        </p>
        <p className="text-sm text-slate-500">
          {t('Sample files live in')}{' '}
          <code className="rounded bg-slate-900/10 px-1.5 py-0.5 font-mono text-xs">/data/menu.yaml</code>{' '}
          {t('and')}{' '}
          <code className="rounded bg-slate-900/10 px-1.5 py-0.5 font-mono text-xs">/data/menu.csv</code>.{' '}
          {t('Edit them locally and drag the file here to re-import.')}
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <MenuImportForm />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white">
        <h2 className="text-lg font-semibold">{t('File format tips')}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-slate-200">
          <li>
            {t(
              'CSV headers should match the template (section, item, modifier, option columns). Leave modifier columns blank for items without options.',
            )}
          </li>
          <li>
            {t('YAML and JSON structures support nested sections → items → modifiers → options.')}
          </li>
          <li>{t('Prices accept decimal dollars and convert to whole cents during import.')}</li>
        </ul>
      </div>
    </div>
  );
}
