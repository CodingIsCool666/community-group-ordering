'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from '@/components/language-provider';
import { formatCurrency } from '@/lib/utils';
import { HelperText } from '@/components/ui/input';

const SUCCESS_BANNER_TEXT =
  '如要 Zelle 付款，請註明地點 + 訂單號碼。例如：North 013';

type StoredOrderSummary = {
  eventName: string;
  eventPickupWindow: string;
  eventPickupStart?: string;
  eventPickupEnd?: string;
  subtotal: number;
  serviceFee: number;
  total: number;
  lines: Array<{
    lineId: string;
    name: string;
    quantity: number;
    note?: string;
    selections: string[];
    total: number;
  }>;
  timestamp: number;
};

type SuccessDetailsProps = {
  pickupCode?: string;
  orderId?: string;
  fallbackEventName?: string;
  fallbackPickupWindow?: string;
};

const truncateId = (value?: string) => {
  if (!value) return '';
  return value.slice(0, 8).toUpperCase();
};

const SuccessDetails = ({
  pickupCode,
  orderId,
  fallbackEventName,
  fallbackPickupWindow,
}: SuccessDetailsProps) => {
  const t = useTranslations();
  const [summary, setSummary] = useState<StoredOrderSummary | null>(null);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('gather-order-summary');
      if (!stored) return;
      const parsed = JSON.parse(stored) as StoredOrderSummary;
      setSummary(parsed);
      sessionStorage.removeItem('gather-order-summary');
    } catch (error) {
      console.error('Unable to load order summary', error);
    }
  }, []);

  const eventName = summary?.eventName ?? fallbackEventName ?? t('Gather Kitchen pickup');
  const pickupWindow =
    summary?.eventPickupWindow ?? fallbackPickupWindow ?? t('See confirmation email for details.');

  return (
    <div className="mx-auto flex w-full max-w-screen-sm flex-col space-y-8">
      <section className="card border border-emerald-200 bg-emerald-50/80 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">
          {t('Order confirmed')}
        </p>
        <div className="mt-4 flex flex-col items-center gap-3">
          {pickupCode ? (
            <>
              {SUCCESS_BANNER_TEXT && (
                <div className="w-full rounded-[calc(var(--radius)/1.5)] border border-rose-200 bg-rose-50 px-4 py-3 text-left text-[1.75rem] font-semibold leading-tight text-rose-700">
                  {SUCCESS_BANNER_TEXT}
                </div>
              )}
              <span className="rounded-[var(--radius)] bg-white px-6 py-3 font-mono text-3xl font-bold tracking-[0.3em] text-slate-900 shadow-[var(--shadow-soft)]">
                {pickupCode}
              </span>
            </>
          ) : (
            <p className="text-base text-slate-600">
              {t('Your order is headed to the kitchen. Keep an eye on your email for updates.')}
            </p>
          )}
        </div>
        {orderId && (
          <p className="mt-4 text-sm uppercase tracking-[0.2em] text-slate-500">
            {t('Reference')}{' '}
            <span className="font-mono font-semibold text-slate-700">
              {truncateId(orderId)}
            </span>
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <header className="space-y-1">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Event')}
          </p>
          <h2 className="text-xl font-semibold text-slate-900 break-words">{eventName}</h2>
          <p className="text-base text-slate-600">{pickupWindow}</p>
        </header>
        <HelperText className="text-sm text-slate-500">
          {t('Bring this code with a photo ID or confirmation email when you arrive.')}
        </HelperText>
      </section>

      <section className="card space-y-4">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Order summary')}
          </p>
        </header>
        {summary ? (
          <>
            <div className="space-y-3">
              {summary.lines.map((line) => (
                <div
                  key={line.lineId}
                  className="rounded-[calc(var(--radius)/1.6)] border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-slate-900">
                        {line.quantity} × {line.name}
                      </p>
                      {line.selections.length > 0 && (
                        <ul className="space-y-1 text-sm text-slate-500">
                          {line.selections.map((entry) => (
                            <li key={entry}>{entry}</li>
                          ))}
                        </ul>
                      )}
                      {line.note && (
                        <p className="text-sm italic text-slate-500">
                          {t('Note: {{text}}', { text: line.note })}
                        </p>
                      )}
                    </div>
                    <span className="text-base font-semibold text-slate-900">
                      {formatCurrency(line.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-4 text-base">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{t('Subtotal')}</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(summary.subtotal)}
                </span>
              </div>
              {summary.serviceFee ? (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">{t('Service fee')}</span>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(summary.serviceFee)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-base font-semibold text-slate-900">
                <span>{t('Total')}</span>
                <span>{formatCurrency(summary.total)}</span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            {t('Order details will arrive by email. Need to edit something? Reach out to the kitchen team.')}
          </p>
        )}
      </section>
    </div>
  );
};

export default SuccessDetails;
