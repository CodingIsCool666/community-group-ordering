'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from '@/components/language-provider';
import { formatCurrency } from '@/lib/utils';
import { HelperText } from '@/components/ui/input';
import { Check, Wallet } from 'lucide-react';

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
  fallbackEventName?: string;
  fallbackPickupWindow?: string;
};

const SuccessDetails = ({
  pickupCode,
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
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <section className="text-center">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-800">
          <Check size={28} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <h1 className="display-type text-3xl sm:text-4xl">{t('Order confirmed')}</h1>
        <div className="mt-6 flex flex-col items-center gap-2">
          {pickupCode ? (
            <>
              <p className="font-medium text-slate-600">{t('Pickup code')}</p>
              <span className="text-5xl leading-tight font-bold tracking-widest text-[var(--primary)] tabular-nums">
                {pickupCode}
              </span>
              <div className="mt-4 flex w-full items-start gap-3 rounded-2xl bg-[var(--tint)] p-4 text-left text-base leading-relaxed text-slate-800">
                <Wallet className="mt-0.5 shrink-0 text-[var(--primary)]" size={20} aria-hidden="true" />
                {t('Pickup payment instructions')}
              </div>
            </>
          ) : (
            <p className="text-base text-slate-600">
              {t('Your order is headed to the kitchen. Keep an eye on your email for updates.')}
            </p>
          )}
        </div>
      </section>

      <section className="card space-y-4">
        <header className="space-y-1">
          <p className="text-base font-semibold text-slate-700">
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
          <p className="text-base font-semibold text-slate-700">
            {t('Order summary')}
          </p>
        </header>
        {summary ? (
          <>
            <div className="space-y-3">
              {summary.lines.map((line) => (
                <div
                  key={line.lineId}
                  className="py-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-balance text-slate-900 [word-break:keep-all] [overflow-wrap:anywhere]">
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
                    <span className="shrink-0 font-semibold tabular-nums text-slate-900">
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
