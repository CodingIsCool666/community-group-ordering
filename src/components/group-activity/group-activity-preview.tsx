'use client';

import Link from 'next/link';
import { ArrowRight, UsersRound } from 'lucide-react';
import { useTranslations } from '@/components/language-provider';
import { buttonClasses } from '@/components/ui/button-classes';
import {
  getActivityPreviewOrders,
  type PublicGroupActivity,
} from '@/lib/group-activity';

type GroupActivityPreviewProps = {
  activity: PublicGroupActivity;
  eventId: string;
};

export const GroupActivityPreview = ({
  activity,
  eventId,
}: GroupActivityPreviewProps) => {
  const t = useTranslations();
  const previewOrders = getActivityPreviewOrders(activity, 3);
  const activityHref = `/group-orders?event=${encodeURIComponent(eventId)}`;

  return (
    <section
      aria-labelledby="group-activity-preview-heading"
      className="rounded-[var(--radius)] border-2 border-amber-300 bg-amber-50 p-4 shadow-[var(--shadow-soft)] sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-950">
          <UsersRound className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-900">
            {t('The group is ordering')}
          </p>
          <h2
            id="group-activity-preview-heading"
            className="truncate text-lg font-bold text-slate-950 sm:text-xl"
          >
            {activity.eventName}
          </h2>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2" aria-label={t('The group is ordering')}>
        <div className="flex flex-col rounded-[var(--radius)] border border-amber-200 bg-white px-3 py-2.5 text-center">
          <dt className="order-2 mt-1 text-sm font-semibold text-slate-700">
            {t('Total orders')}
          </dt>
          <dd className="order-1 tabular-nums text-3xl font-bold leading-none text-[#0b4a8b]">
            {activity.orderCount}
          </dd>
        </div>
        <div className="flex flex-col rounded-[var(--radius)] border border-amber-200 bg-white px-3 py-2.5 text-center">
          <dt className="order-2 mt-1 text-sm font-semibold text-slate-700">
            {t('Dishes ordered')}
          </dt>
          <dd className="order-1 tabular-nums text-3xl font-bold leading-none text-[#0b4a8b]">
            {activity.dishCount}
          </dd>
        </div>
      </dl>

      {previewOrders.length > 0 ? (
        <ol className="mt-3 divide-y divide-amber-200 rounded-[var(--radius)] border border-amber-200 bg-white px-3">
          {previewOrders.map((order, index) => (
            <li
              key={`${order.firstName}-${index}`}
              className="grid gap-0.5 py-2.5 sm:grid-cols-[minmax(7rem,auto)_1fr] sm:gap-3"
            >
              <p className="truncate text-base font-bold text-slate-900">
                {t('{{name}} ordered', { name: order.firstName })}
              </p>
              <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm leading-snug text-slate-700 sm:justify-end">
                {order.items.map((item, itemIndex) => (
                  <li key={`${item.itemId ?? item.name}-${itemIndex}`}>
                    <span className="tabular-nums font-semibold">{item.quantity}×</span>{' '}
                    {item.name}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] border border-dashed border-amber-300 bg-white px-3 py-3 text-sm font-medium text-slate-700">
          {activity.orderCount > 0
            ? t('Orders are coming in. Shared dishes will appear here.')
            : t('Ordering is open. Be the first to share your dishes.')}
        </p>
      )}

      <Link
        href={activityHref}
        className={buttonClasses({
          variant: 'primary',
          size: 'md',
          className: 'mt-3 w-full justify-center',
        })}
      >
        {t('See what everyone ordered')}
        <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
    </section>
  );
};
