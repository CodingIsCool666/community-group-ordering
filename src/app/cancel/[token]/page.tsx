import Link from 'next/link';
import {
  isCancellableStatus,
  isEventCancellable,
  loadOrderForCancel,
} from '@/lib/orders/cancel';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { CancelClient } from './cancel-client';

type PageProps = {
  params: Promise<{ token: string }>;
};

const CancelMessage = ({
  label,
  title,
  description,
  backLabel,
}: {
  label: string;
  title: string;
  description: string;
  backLabel: string;
}) => (
  <main className="container mx-auto w-full max-w-screen-sm px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
    <section className="card space-y-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        {label}
      </p>
      <h1 className="text-3xl font-semibold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{description}</p>
      <div className="pt-2">
        <Link
          href="/"
          className="btn btn-ghost inline-flex w-full justify-center rounded-full border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          {backLabel}
        </Link>
      </div>
    </section>
  </main>
);

export default async function CancelPage({ params }: PageProps) {
  const { token } = await params;
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const label = t('Edit or cancel order');
  const backLabel = t('Back to home');
  if (!token) {
    return (
      <CancelMessage
        label={label}
        backLabel={backLabel}
        title={t('Link expired')}
        description={t('We could not verify this order link. Please use the latest email.')}
      />
    );
  }

  try {
    const order = await loadOrderForCancel(token);
    if (!order) {
      return (
        <CancelMessage
          label={label}
          backLabel={backLabel}
          title={t('Order not found')}
          description={t('This order link may have expired or the order was already removed.')}
        />
      );
    }

    if (order.status === 'CANCELLED') {
      return (
        <CancelMessage
          label={label}
          backLabel={backLabel}
          title={t('Already cancelled')}
          description={t('This order has already been cancelled. If you still need assistance, contact the kitchen team.')}
        />
      );
    }

    if (!isCancellableStatus(order.status) || !isEventCancellable(order.event)) {
      return (
        <CancelMessage
          label={label}
          backLabel={backLabel}
          title={t('Order can no longer be changed')}
          description={t('Your order is being prepared or ready for pickup. Reach out to the kitchen directly if you need help.')}
        />
      );
    }

    const menu = getActiveMenu(await fetchMenuCached());

    return (
      <main className="container mx-auto w-full max-w-screen-sm px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
        <CancelClient token={token} menu={menu} />
      </main>
    );
  } catch (error) {
    console.error('[cancel] page load failed', error);
    return (
      <CancelMessage
        label={label}
        backLabel={backLabel}
        title={t('Something went wrong')}
        description={t('We are unable to load your order right now. Please try again in a moment.')}
      />
    );
  }
}
