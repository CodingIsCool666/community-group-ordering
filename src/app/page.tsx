export const dynamic = 'force-dynamic';

import Link from 'next/link';
import Image from 'next/image';
import { ClipboardList, MessageCircle, Search, TicketCheck, Wallet } from 'lucide-react';
import { PickupWindows } from '@/components/pickup-windows';
import { fetchOpenEvents, fetchUpcomingEvents } from '@/lib/events';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import styles from './page.module.css';

const helpTopics = [
  { title: 'Order help', detail: 'How to view dishes', icon: ClipboardList },
  { title: 'Save your pickup code', detail: 'Pickup code instructions', icon: TicketCheck },
  { title: 'Cancellation help', detail: 'Cancellation instructions', icon: MessageCircle },
];

export default async function HomePage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEvents(),
    fetchUpcomingEvents(4),
  ]);

  return (
    <main className="page-shell pb-6">
      <section className={styles.hero}>
        <div className={styles.intro}>
          <h1 className="display-type">
            <span>{t('Handmade')}</span>{' '}<em>{t('Dumplings')}</em>
          </h1>
          <p>{t('Pickup ordering')}</p>
          <Link href="/order-search" className="glass btn mt-4 bg-white/70 hover:bg-white sm:mt-6 sm:px-5">
            <Search size={18} aria-hidden="true" />
            {t('Search my own order')}
          </Link>
        </div>
        <Image
          src="/globe.svg"
          alt="Dumpling Order"
          width={1166}
          height={1177}
          loading="eager"
          sizes="(max-width: 659px) 52vw, (min-width: 1000px) 400px, 40vw"
          className={styles.art}
        />
      </section>
      <div className="space-y-7 sm:space-y-9">
        <PickupWindows home locale={locale} openEvents={openEvents} upcomingEvents={upcomingEvents} />
        <div className="flex items-center gap-3 text-[.9375rem] leading-snug text-slate-700 sm:text-base">
          <Wallet size={19} aria-hidden="true" className="shrink-0 text-[var(--primary)]" />
          <p>{t('Pickup payment methods')}</p>
        </div>
      </div>
      <section className="mt-7 space-y-5 border-t border-slate-200 pt-7">
        <h2 className="text-lg font-semibold">{t('Pickup phone reminder')}</h2>
        <div className="grid gap-5 sm:grid-cols-3 sm:gap-8">
          {helpTopics.map(({ title, detail, icon: Icon }) => (
            <div key={title}>
              <h3 className="flex items-start gap-2 font-semibold">
                <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--primary)]" />
                {t(title)}
              </h3>
              <p className="mt-2 text-[.9375rem] leading-relaxed text-slate-600">{t(detail)}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
