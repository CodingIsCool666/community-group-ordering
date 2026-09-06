'use client';

import Link from 'next/link';
import { ArrowLeft, UsersRound } from 'lucide-react';
import { useTranslations } from '@/components/language-provider';
import MobileFooterBar from '@/components/layout/MobileFooterBar';
import { buttonClasses } from '@/components/ui/button-classes';
import type { PublicGroupActivity } from '@/lib/group-activity';
import { useGroupActivityState } from './use-group-activity';

type GroupActivityFeedProps = {
  eventId: string;
  initialActivity: PublicGroupActivity;
};

export const GroupActivityFeed = ({
  eventId,
  initialActivity,
}: GroupActivityFeedProps) => {
  const t = useTranslations();
  const { activity, isLoading, hasRefreshError } = useGroupActivityState(
    eventId,
    initialActivity,
  );
  const menuHref = `/menu?event=${encodeURIComponent(eventId)}`;

  return (
    <>
      <div className="space-y-4 pb-24 md:pb-0">
        <section
          aria-labelledby="group-orders-heading"
          className="rounded-[var(--radius)] border border-slate-300 bg-[#082f5f] p-5 text-white shadow-[var(--shadow-soft)] sm:p-6"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#082f5f]">
              <UsersRound className="h-6 w-6" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-200">
                {t('The group is ordering')}
              </p>
              <h1
                id="group-orders-heading"
                className="text-2xl font-bold text-white sm:text-3xl"
              >
                {activity?.eventName ?? initialActivity.eventName}
              </h1>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="flex flex-col rounded-[var(--radius)] border border-white/40 bg-white px-3 py-3 text-center text-slate-950">
              <dt className="order-2 mt-1 text-sm font-semibold text-slate-700">
                {t('Total orders')}
              </dt>
              <dd className="order-1 tabular-nums text-3xl font-bold leading-none text-[#0b4a8b] sm:text-4xl">
                {activity?.orderCount ?? initialActivity.orderCount}
              </dd>
            </div>
            <div className="flex flex-col rounded-[var(--radius)] border border-white/40 bg-white px-3 py-3 text-center text-slate-950">
              <dt className="order-2 mt-1 text-sm font-semibold text-slate-700">
                {t('Dishes ordered')}
              </dt>
              <dd className="order-1 tabular-nums text-3xl font-bold leading-none text-[#0b4a8b] sm:text-4xl">
                {activity?.dishCount ?? initialActivity.dishCount}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-sm leading-relaxed text-slate-100">
            {t('Your contact details, notes, and allergies always stay private.')}
          </p>
        </section>

        {hasRefreshError ? (
          <p className="rounded-[var(--radius)] border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
            {t('Updates are temporarily delayed. Showing the latest activity.')}
          </p>
        ) : null}

        <section
          aria-labelledby="shared-orders-heading"
          className="overflow-hidden rounded-[var(--radius)] border border-slate-300 bg-white shadow-[var(--shadow-soft)]"
        >
          <header className="border-b border-slate-200 bg-amber-50 px-4 py-3">
            <h2
              id="shared-orders-heading"
              className="text-xl font-bold text-slate-950"
            >
              {t('See what everyone ordered')}
            </h2>
          </header>

          {activity?.orders.length ? (
            <ol className="divide-y divide-slate-200">
              {activity.orders.map((order, index) => (
                <li
                  key={`${order.firstName}-${index}`}
                  className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(8rem,auto)_1fr] sm:items-start sm:gap-4"
                >
                  <p className="truncate text-base font-bold text-slate-950">
                    {t('{{name}} ordered', { name: order.firstName })}
                  </p>
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm leading-snug text-slate-700 sm:justify-end">
                    {order.items.map((item, itemIndex) => (
                      <li key={`${item.itemId ?? item.name}-${itemIndex}`}>
                        <span className="tabular-nums font-bold text-[#0b4a8b]">
                          {item.quantity}×
                        </span>{' '}
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          ) : isLoading ? (
            <p className="px-4 py-6 text-center text-sm font-medium text-slate-600">
              {t('Loading group orders...')}
            </p>
          ) : (
            <p className="px-4 py-6 text-center text-sm font-medium text-slate-700">
              {(activity?.orderCount ?? 0) > 0
                ? t('Orders are coming in. Shared dishes will appear here.')
                : t('Ordering is open. Be the first to share your dishes.')}
            </p>
          )}
        </section>

        <div className="hidden md:block">
          <Link
            href={menuHref}
            className={buttonClasses({
              variant: 'primary',
              size: 'lg',
              className: 'justify-center',
            })}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
            {t('Back to menu')}
          </Link>
        </div>
      </div>

      <MobileFooterBar className="md:hidden">
        <Link
          href={menuHref}
          className={buttonClasses({
            variant: 'primary',
            size: 'lg',
            className: 'w-full justify-center',
          })}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
          {t('Back to menu')}
        </Link>
      </MobileFooterBar>
    </>
  );
};
