import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import OrderSearchClient from '@/components/order-search/order-search-client';

export default async function OrderSearchPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  return (
    <main className="container mx-auto flex min-h-app max-w-screen-md flex-col gap-8 px-4 py-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
      <section className="card space-y-4">
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Order lookup')}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            {t('Search my own order')}
          </h1>
          <p className="text-base text-slate-600">
            {t('Enter your phone number to find your orders.')}
          </p>
        </header>
        <OrderSearchClient />
      </section>
    </main>
  );
}
