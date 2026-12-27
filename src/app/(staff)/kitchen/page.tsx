import { assertAdminSession } from '@/lib/auth';
import {
  fetchAllEventsService,
  fetchEventByIdService,
} from '@/lib/events';
import {
  fetchOrdersForEvent,
  fetchMenuItemNicknamesForOrders,
  summarizeOrders,
} from '@/lib/orders-service';
import KitchenClient from './kitchen-client';
import { StaffNavigation } from '../admin/admin/staff-navigation';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

type Props = {
  searchParams: Promise<{ event?: string }>;
};

export default async function KitchenPage({ searchParams }: Props) {
  await assertAdminSession();
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  const events = await fetchAllEventsService();
  if (!events.length) {
    return (
      <main className="page-shell pt-4 pb-10 [overflow-wrap:anywhere] sm:pt-6">
        <StaffNavigation />
        <div className="card text-center">
          <p className="text-sm font-semibold text-[var(--primary)]">
            {t('Kitchen dashboard')}
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            {t('No events configured')}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {t('Create an event from the admin console to start collecting orders.')}
          </p>
        </div>
      </main>
    );
  }

  const params = await searchParams;
  const requestedEventId = params?.event;
  const derivedEventId = events.some((event) => event.id === requestedEventId)
    ? (requestedEventId as string)
    : events[0].id;

  const event = await fetchEventByIdService(derivedEventId);
  if (!event) {
    return (
      <main className="page-shell pt-4 pb-10 [overflow-wrap:anywhere] sm:pt-6">
        <StaffNavigation />
        <div className="card text-center">
          <p className="text-sm font-semibold text-[var(--primary)]">
            {t('Kitchen dashboard')}
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            {t('Events table pending setup')}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {t('Run the Supabase migration to populate the events table, then refresh this page.')}
          </p>
        </div>
      </main>
    );
  }
  const orders = await fetchOrdersForEvent(event.id);
  const aggregates = summarizeOrders(orders);
  const itemNicknames = await fetchMenuItemNicknamesForOrders(orders);

  return (
    <main className="page-shell pt-4 pb-10 [overflow-wrap:anywhere] sm:pt-6">
      <StaffNavigation />
      <KitchenClient
        events={events}
        initialEventId={event.id}
        initialData={{
          orders,
          aggregates,
          itemNicknames,
        }}
      />
    </main>
  );
}
