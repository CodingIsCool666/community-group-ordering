'use client';

import { useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useLanguage, useTranslations } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input, Label, ErrorText, HelperText } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';
import { formatPhoneNumber, normalizePhoneNumber } from '@/lib/phone';
import { formatWindowRange } from '@/lib/time';

type OrderLookupItem = {
  id: string;
  created_at: string;
  pickup_code: string | null;
  total_cents: number;
  customer_name: string;
  order_items: Array<{
    id: string;
    qty: number;
    unit_price_cents: number;
    item_name_snapshot: string;
    order_item_options: Array<{
      id: string;
      label_snapshot: string;
    }>;
  }>;
  event?: {
    name: string;
    pickup_start: string;
    pickup_end: string;
    pickup_location: string | null;
    status: string;
  } | null;
};

type LookupResponse = {
  orders: OrderLookupItem[];
};

type FormValues = {
  phone: string;
};

const formatOrderNumber = (order: OrderLookupItem) => {
  if (order.pickup_code) return order.pickup_code;
  return order.id.slice(0, 8).toUpperCase();
};

export default function OrderSearchClient() {
  const { locale } = useLanguage();
  const t = useTranslations();
  const [orders, setOrders] = useState<OrderLookupItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { phone: '' },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const onSubmit = handleSubmit(async (values) => {
    setLoading(true);
    setError(null);
    setOrders(null);
    try {
      const digits = normalizePhoneNumber(values.phone);
      const formatted = formatPhoneNumber(digits);
      const response = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: formatted }),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? t('Unable to find orders.'));
      }
      const payload = (await response.json()) as LookupResponse;
      setOrders(payload.orders ?? []);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = t('Search complete.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('Something went wrong.');
      setError(message);
      toast.error(message);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
    } finally {
      setLoading(false);
    }
  });

  const resultSummary = useMemo(() => {
    if (!orders) return null;
    if (!orders.length) return t('No orders found for this phone number.');
    return t('{{count}} orders found', { count: orders.length });
  }, [orders, t]);

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="order-phone">{t('Phone')}</Label>
          <Input
            id="order-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className="text-base"
            aria-invalid={Boolean(errors.phone)}
            {...register('phone', {
              required: true,
              validate: (value) => normalizePhoneNumber(value).length === 10,
              onBlur: (event) => {
                const formatted = formatPhoneNumber(event.target.value);
                setValue('phone', formatted, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              },
            })}
          />
          {errors.phone && (
            <ErrorText>{t('Enter a 10-digit phone number.')}</ErrorText>
          )}
          <HelperText>{t('Use the same phone number you used at checkout.')}</HelperText>
        </div>
        <Button type="submit" disabled={loading} className="w-full justify-center">
          {loading ? t('Searching...') : t('Search')}
        </Button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-[calc(var(--radius)/1.4)] border border-rose-200 bg-rose-50 px-4 py-3 text-base text-rose-700"
        >
          {error}
        </div>
      )}

      {orders && (
        <div className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            {resultSummary}
          </p>
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-semibold text-slate-900">
                  {t('Order number')}:{' '}
                  <span className="font-mono">{formatOrderNumber(order)}</span>
                </p>
                <span className="text-sm font-semibold text-slate-700">
                  {t('Total')} {formatCurrency(order.total_cents)}
                </span>
              </div>
              <div className="mt-3 space-y-1 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-700">{t('Full name')}:</span>{' '}
                  {order.customer_name}
                </p>
                {order.event?.name && (
                  <p>
                    <span className="font-semibold text-slate-700">{t('Event')}:</span>{' '}
                    {order.event.name}
                  </p>
                )}
                {order.event?.pickup_start && order.event?.pickup_end && (
                  <p>
                    <span className="font-semibold text-slate-700">
                      {t('Pickup window:')}
                    </span>{' '}
                    {formatWindowRange(
                      order.event.pickup_start,
                      order.event.pickup_end,
                      locale,
                    )}
                  </p>
                )}
                {order.event?.pickup_location && (
                  <p>
                    <span className="font-semibold text-slate-700">{t('Location')}:</span>{' '}
                    {order.event.pickup_location}
                  </p>
                )}
              </div>
              <div className="mt-3 space-y-2 text-sm text-slate-700">
                {order.order_items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">
                          {t('{{quantity}} × {{item}}', {
                            quantity: item.qty,
                            item: item.item_name_snapshot,
                          })}
                        </p>
                        {item.order_item_options.length > 0 && (
                          <ul className="space-y-1 text-xs text-slate-500">
                            {item.order_item_options.map((opt) => (
                              <li key={opt.id}>{opt.label_snapshot}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatCurrency(item.unit_price_cents * item.qty)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div aria-live="polite" aria-atomic="true" className="sr-only" ref={liveRegionRef} />
    </div>
  );
}
