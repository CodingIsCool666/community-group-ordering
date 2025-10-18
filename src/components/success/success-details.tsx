'use client';

import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, ClipboardCopy } from 'lucide-react';
import { useTranslations } from '@/components/language-provider';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { HelperText } from '@/components/ui/input';

type StoredOrderSummary = {
  eventName: string;
  eventPickupWindow: string;
  eventPickupStart?: string;
  eventPickupEnd?: string;
  subtotal: number;
  tax: number;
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
  fallbackPickupStart?: string;
  fallbackPickupEnd?: string;
};

const toICSDate = (iso?: string) => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
};

const buildCalendarDataUri = (
  summary: StoredOrderSummary | null,
  fallbackName: string,
  fallbackStart?: string,
  fallbackEnd?: string,
  pickupCode?: string,
) => {
  const start = summary?.eventPickupStart ?? fallbackStart;
  const end = summary?.eventPickupEnd ?? fallbackEnd;
  const icsStart = toICSDate(start);
  const icsEnd = toICSDate(end);
  if (!icsStart || !icsEnd) return null;
  const title = `Pickup - ${summary?.eventName ?? fallbackName}`;
  const description = pickupCode
    ? `Show pickup code ${pickupCode} when you arrive.`
    : 'Pickup confirmed.';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gather Kitchen//Order Confirmation//EN',
    'BEGIN:VEVENT',
    `DTSTAMP:${icsStart}`,
    `DTSTART:${icsStart}`,
    `DTEND:${icsEnd}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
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
  fallbackPickupStart,
  fallbackPickupEnd,
}: SuccessDetailsProps) => {
  const t = useTranslations();
  const [summary, setSummary] = useState<StoredOrderSummary | null>(null);
  const [copied, setCopied] = useState(false);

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

  const calendarHref = useMemo(
    () =>
      buildCalendarDataUri(
        summary,
        eventName,
        fallbackPickupStart,
        fallbackPickupEnd,
        pickupCode,
      ),
    [eventName, summary, fallbackPickupStart, fallbackPickupEnd, pickupCode],
  );

  const handleCopy = async () => {
    if (!pickupCode) return;
    try {
      await navigator.clipboard.writeText(pickupCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Clipboard copy failed', error);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-screen-sm flex-col space-y-8">
      <section className="card border border-emerald-200 bg-emerald-50/80 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-600">
          {t('Order confirmed')}
        </p>
        <div className="mt-4 flex flex-col items-center gap-3">
          {pickupCode ? (
            <>
              <span className="rounded-[var(--radius)] bg-white px-6 py-3 font-mono text-3xl font-bold tracking-[0.3em] text-slate-900 shadow-[var(--shadow-soft)]">
                {pickupCode}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleCopy}
                className="w-full max-w-xs items-center gap-2 rounded-full justify-center sm:w-auto"
              >
                {copied ? (
                  <>
                    <ClipboardCheck className="h-4 w-4" />
                    {t('Copied')}
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-4 w-4" />
                    {t('Copy pickup code')}
                  </>
                )}
              </Button>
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
        {calendarHref && (
          <a
            href={calendarHref}
            download="gather-pickup.ics"
            className="btn btn-ghost inline-flex w-full justify-center rounded-full border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            {t('Add to calendar')}
          </a>
        )}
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
                        {line.quantity} Ã— {line.name}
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
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{t('Tax')}</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(summary.tax)}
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
