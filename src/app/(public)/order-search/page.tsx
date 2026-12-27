import { Search } from 'lucide-react';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import OrderSearchClient from '@/components/order-search/order-search-client';

export default async function OrderSearchPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  return (
    <main className="page-shell max-w-xl py-8 sm:py-16">
      <section className="card space-y-7 sm:p-8">
        <header className="space-y-3">
          <Search aria-hidden="true" className="mb-5 text-[var(--primary)]" size={32} />
          <h1 className="display-type text-3xl sm:text-4xl">{t('Search my own order')}</h1>
          <p className="text-base text-slate-600">
            {t('Enter your phone number to find your orders.')}
          </p>
        </header>
        <OrderSearchClient />
      </section>
    </main>
  );
}
