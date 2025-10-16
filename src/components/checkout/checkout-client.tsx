'use client';

import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MenuCategory } from '@/lib/menu';
import { useCartStore } from '@/lib/state/cart-store';
import { calculateCartSubtotal, calculateLineTotal } from '@/lib/cart';
import { formatCurrency } from '@/lib/utils';
import { TAX_RATE, SERVICE_FEE } from '@/lib/config';
import { useTranslations } from '@/components/language-provider';

type CheckoutFormValues = {
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  notes?: string;
};

type CheckoutClientProps = {
  menu: MenuCategory[];
  eventId: string;
  eventName: string;
  eventPickupWindow: string;
};

export const CheckoutClient = ({
  menu,
  eventId,
  eventName,
  eventPickupWindow,
}: CheckoutClientProps) => {
  const router = useRouter();
  const t = useTranslations();
  const lines = useCartStore((store) => store.lines);
  const clear = useCartStore((store) => store.clear);
  const subtotal = calculateCartSubtotal(menu, { lines });
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + tax + SERVICE_FEE;
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    defaultValues: {
      customer_name: '',
      customer_email: '',
      customer_phone: '',
      notes: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!lines.length) {
      setError(t('Your cart is empty.'));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const trimmedPhone = values.customer_phone?.trim();
      const trimmedNotes = values.notes?.trim();
      const requestBody = {
        event_id: eventId,
        customer_name: values.customer_name.trim(),
        customer_email: values.customer_email.trim(),
        customer_phone: trimmedPhone ? trimmedPhone : undefined,
        notes: trimmedNotes ? trimmedNotes : undefined,
        items: lines.map((line) => ({
          item_id: line.itemId,
          qty: line.quantity,
          selected_option_value_ids: line.selections.map(
            (selection) => selection.valueId,
          ),
          notes: line.note,
        })),
      };
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? t('Unable to submit order.'));
      }
      const payload = await response.json();
      clear();
      const searchParams = new URLSearchParams();
      if (payload.pickupCode) searchParams.set('code', payload.pickupCode);
      if (payload.orderId) searchParams.set('orderId', payload.orderId);
      const query = searchParams.toString();
      router.push(`/success${query ? `?${query}` : ''}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Something went wrong.'));
    } finally {
      setLoading(false);
    }
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Checkout')}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">{eventName}</h1>
          <p className="text-sm text-slate-600">
            {t('Pickup window: {{window}}', { window: eventPickupWindow })}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Name *')}
            </label>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              {...register('customer_name', { required: true })}
            />
            {errors.customer_name && (
              <p className="text-xs text-red-500">{t('Enter your name.')}</p>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Email *')}
            </label>
            <input
              type="email"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              {...register('customer_email', { required: true })}
            />
            {errors.customer_email && (
              <p className="text-xs text-red-500">{t('Enter an email.')}</p>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Phone')}
            </label>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              {...register('customer_phone')}
            />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Pickup note')}
          </label>
          <textarea
            rows={3}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            {...register('notes')}
          />
        </div>
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading || !lines.length}
          className="w-full rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
        >
          {loading
            ? t('Submitting...')
            : t('Place order ({{total}})', { total: formatCurrency(total) })}
        </button>
      </form>
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Cart summary')}
          </p>
        </div>
        <div className="space-y-3">
          {lines.length === 0 && (
            <p className="text-sm text-slate-500">{t('Your cart is empty.')}</p>
          )}
          {lines.map((line) => {
          const item = menu
            .flatMap((category) => category.items ?? [])
            .find((entry) => entry.id === line.itemId);
            if (!item) return null;
            const lineTotal = calculateLineTotal(menu, line);
          return (
            <div key={line.lineId} className="rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">
                  {line.quantity} x {item.name}
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatCurrency(lineTotal)}
                </p>
              </div>
              {line.note && (
                <p className="text-xs italic text-slate-500">
                  {t('Note: {{text}}', { text: line.note })}
                </p>
              )}
              <p className="text-xs text-slate-500">
                {line.selections
                  .map((selection) => {
                    const option = item.options?.find(
                      (opt) => opt.id === selection.optionId,
                      );
                      const value = option?.values?.find(
                        (val) => val.id === selection.valueId,
                      );
                      return value ? `${option?.name}: ${value.label}` : null;
                    })
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            );
          })}
        </div>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">{t('Subtotal')}</span>
            <span className="font-semibold">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">
              {t('Tax ({{rate}}%)', { rate: (TAX_RATE * 100).toFixed(2) })}
            </span>
            <span className="font-semibold">{formatCurrency(tax)}</span>
          </div>
          {SERVICE_FEE ? (
            <div className="flex justify-between">
              <span className="text-slate-600">{t('Service fee')}</span>
              <span className="font-semibold">{formatCurrency(SERVICE_FEE)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold text-slate-900">
            <span>{t('Total')}</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};











