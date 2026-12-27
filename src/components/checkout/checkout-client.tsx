'use client';

import { useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { MenuCategory, MenuItem } from '@/lib/menu';
import {
  CartSelection,
  calculateCartSubtotal,
  calculateLineTotal,
} from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';
import { formatCurrency } from '@/lib/utils';
import { SERVICE_FEE } from '@/lib/config';
import { useTranslations } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import MobileFooterBar from '@/components/layout/MobileFooterBar';
import { Input, Textarea, Label, ErrorText, HelperText } from '@/components/ui/input';
import { buttonClasses } from '@/components/ui/button-classes';
import { Dialog } from '@/components/ui/dialog';
import { formatPhoneNumber, normalizePhoneNumber } from '@/lib/phone';

type CheckoutFormValues = {
  customer_name: string;
  customer_phone: string;
  notes?: string;
};

type CheckoutOrderRequest = {
  event_id: string;
  customer_name: string;
  customer_phone: string;
  notes?: string;
  items: Array<{
    item_id: string;
    qty: number;
    selected_option_value_ids: string[];
    notes?: string;
  }>;
};

type SubmitOrderResponse = {
  orderId?: string;
  pickupCode?: string;
};

type CheckoutClientProps = {
  menu: MenuCategory[];
  eventId: string;
  eventName: string;
  eventPickupWindow: string;
  eventPickupStart: string;
  eventPickupEnd: string;
};

const getLineSelectionLabels = (
  item: MenuItem | undefined,
  selections: CartSelection[],
) => {
  if (!item) return [];
  return selections
    .map((selection) => {
      const option = item.options?.find((opt) => opt.id === selection.optionId);
      const value = option?.values?.find((entry) => entry.id === selection.valueId);
      if (!option || !value) return null;
      return `${option.name}: ${value.label}`;
    })
    .filter((label): label is string => Boolean(label));
};

export const CheckoutClient = ({
  menu,
  eventId,
  eventName,
  eventPickupWindow,
  eventPickupStart,
  eventPickupEnd,
}: CheckoutClientProps) => {
  const router = useRouter();
  const t = useTranslations();
  const lines = useCartStore((store) => store.lines);
  const clear = useCartStore((store) => store.clear);
  const subtotal = useMemo(
    () => calculateCartSubtotal(menu, { lines }),
    [menu, lines],
  );
  const total = subtotal + SERVICE_FEE;
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingDuplicateOrder, setPendingDuplicateOrder] =
    useState<CheckoutOrderRequest | null>(null);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  const menuIndex = useMemo(() => {
    const map = new Map<string, MenuItem>();
    menu.forEach((category) => {
      (category.items ?? []).forEach((item) => map.set(item.id, item));
    });
    return map;
  }, [menu]);

  const summaryLines = useMemo(
    () =>
      lines.map((line) => {
        const item = menuIndex.get(line.itemId);
        return {
          lineId: line.lineId,
          name: item?.name ?? t('Item removed'),
          quantity: line.quantity,
          note: line.note,
          selections: getLineSelectionLabels(item, line.selections),
          total: calculateLineTotal(menu, line),
        };
      }),
    [lines, menu, menuIndex, t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<CheckoutFormValues>({
    defaultValues: {
      customer_name: '',
      customer_phone: '',
      notes: '',
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const finishOrderSubmission = (payload: SubmitOrderResponse) => {
    if (typeof window !== 'undefined') {
      const summaryPayload = {
        eventName,
        eventPickupWindow,
        eventPickupStart,
        eventPickupEnd,
        subtotal,
        serviceFee: SERVICE_FEE,
        total,
        lines: summaryLines,
        timestamp: Date.now(),
      };
      sessionStorage.setItem(
        'gather-order-summary',
        JSON.stringify(summaryPayload),
      );
    }

    clear();
    toast.success(t('Order placed!'));
    const searchParams = new URLSearchParams();
    if (payload.pickupCode) searchParams.set('code', payload.pickupCode);
    if (payload.orderId) searchParams.set('orderId', payload.orderId);
    searchParams.set('eventName', eventName);
    searchParams.set('pickupWindow', eventPickupWindow);
    searchParams.set('pickupStart', eventPickupStart);
    searchParams.set('pickupEnd', eventPickupEnd);
    const query = searchParams.toString();
    router.push(`/success${query ? `?${query}` : ''}`);
  };

  const submitOrderRequest = async (
    requestBody: CheckoutOrderRequest,
    options: { allowDuplicateOrder: boolean },
  ): Promise<{ duplicate: boolean; payload?: SubmitOrderResponse }> => {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...requestBody,
        allow_duplicate_order: options.allowDuplicateOrder,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      orderId?: string;
      pickupCode?: string;
    };

    if (!response.ok) {
      if (response.status === 409 && payload.code === 'DUPLICATE_ORDER') {
        return { duplicate: true };
      }
      throw new Error(payload.error ?? t('Unable to submit order.'));
    }

    return {
      duplicate: false,
      payload: {
        orderId: payload.orderId,
        pickupCode: payload.pickupCode,
      },
    };
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!lines.length) {
      const message = t('Your cart is empty.');
      setError(message);
      toast.error(message);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const formattedPhone = formatPhoneNumber(values.customer_phone);
      const trimmedNotes = values.notes?.trim();
      const requestBody: CheckoutOrderRequest = {
        event_id: eventId,
        customer_name: values.customer_name.trim(),
        customer_phone: formattedPhone,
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
      const result = await submitOrderRequest(requestBody, {
        allowDuplicateOrder: false,
      });
      if (result.duplicate) {
        setPendingDuplicateOrder(requestBody);
        return;
      }
      if (result.payload) {
        finishOrderSubmission(result.payload);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t('Something went wrong.');
      setError(message);
      toast.error(message);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
    } finally {
      setLoading(false);
    }
  });

  const handleDeclineDuplicateOrder = () => {
    if (loading) return;
    setPendingDuplicateOrder(null);
  };

  const handleConfirmDuplicateOrder = async () => {
    if (!pendingDuplicateOrder) return;
    setError(null);
    setLoading(true);
    try {
      const result = await submitOrderRequest(pendingDuplicateOrder, {
        allowDuplicateOrder: true,
      });
      if (result.duplicate) {
        throw new Error(t('Unable to submit order.'));
      }
      if (result.payload) {
        setPendingDuplicateOrder(null);
        finishOrderSubmission(result.payload);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t('Something went wrong.');
      setError(message);
      toast.error(message);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
    } finally {
      setLoading(false);
    }
  };

  const checkoutDisabled = loading || !lines.length;

  return (
    <>
      <form
        id="checkout-form"
        onSubmit={onSubmit}
        className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      >
        <section className="card space-y-6">
          <header className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Checkout')}
            </p>
            <h2 className="text-2xl font-semibold text-slate-900 leading-snug">
              {eventName}
            </h2>
            <p className="text-base text-slate-600">
              {t('Pickup window: {{window}}', { window: eventPickupWindow })}
            </p>
          </header>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="customer_name">{t('Full name')}</Label>
              <Input
                id="customer_name"
                autoComplete="name"
                className="text-base"
                aria-invalid={Boolean(errors.customer_name)}
                {...register('customer_name', { required: true })}
              />
          {errors.customer_name && (
            <ErrorText>{t('Enter your name.')}</ErrorText>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="customer_phone">{t('Phone')}</Label>
          <Input
            id="customer_phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className="text-base"
            aria-invalid={Boolean(errors.customer_phone)}
            {...register('customer_phone', {
              required: true,
              validate: (value) => normalizePhoneNumber(value).length === 10,
              onBlur: (event) => {
                const formatted = formatPhoneNumber(event.target.value);
                setValue('customer_phone', formatted, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              },
            })}
          />
          {errors.customer_phone && (
            <ErrorText>{t('Enter a 10-digit phone number.')}</ErrorText>
          )}
          <HelperText>
            {t('We will only call if the kitchen needs clarification.')}
          </HelperText>
        </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notes">{t('Pickup note')}</Label>
              <Textarea
                id="notes"
                rows={3}
                maxLength={280}
                placeholder={t('Allergies, arrival timing, or other helpful details')}
                {...register('notes')}
              />
              <HelperText>{t('Optional. 280 characters max.')}</HelperText>
            </div>
          </div>
          {error && (
            <div
              role="alert"
              className="rounded-[calc(var(--radius)/1.4)] border border-rose-200 bg-rose-50 px-4 py-3 text-base text-rose-700"
            >
              {error}
            </div>
          )}
          <div className="hidden items-center justify-between gap-3 border-t border-slate-200 pt-4 lg:flex">
            <div className="flex flex-col">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                {t('Amount due')}
              </span>
              <span className="text-lg font-semibold text-slate-900">
                {formatCurrency(total)}
              </span>
            </div>
            <Button
              type="submit"
              disabled={checkoutDisabled}
              className="min-w-[220px] justify-center"
            >
              {loading
                ? t('Submitting...')
                : t('Place order ({{total}})', { total: formatCurrency(total) })}
            </Button>
          </div>
        </section>
        <aside className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Order summary')}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                {lines.length
                  ? t('{{count}} items', { count: lines.length })
                  : t('Empty')}
              </span>
              <Link
                href={`/menu?event=${encodeURIComponent(eventId)}`}
                className={buttonClasses({
                  variant: 'ghost',
                  size: 'sm',
                  className:
                    'h-9 rounded-full border-slate-200 bg-white px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-600',
                })}
              >
                {t('Edit cart')}
              </Link>
            </div>
          </div>
          <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
            {summaryLines.length === 0 ? (
              <div className="rounded-[calc(var(--radius)/1.5)] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-base text-slate-500">
                {t('Your cart is empty. Add items from the menu first.')}
              </div>
            ) : (
              summaryLines.map((line) => (
                <div
                  key={line.lineId}
                  className="rounded-[calc(var(--radius)/1.6)] border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-slate-900">
                        {line.quantity} {'×'} {line.name}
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
              ))
            )}
          </div>
          <div className="space-y-2 text-base">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">{t('Subtotal')}</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(subtotal)}
              </span>
            </div>
            {SERVICE_FEE ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{t('Service fee')}</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(SERVICE_FEE)}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
              <span>{t('Total')}</span>
              <span>{formatCurrency(total)}</span>
            </div>
            <HelperText className="text-sm text-slate-500">
              {t('Double-check dietary notes before submitting. You can edit items from the menu if needed.')}
            </HelperText>
          </div>
        </aside>
      </form>

      <MobileFooterBar className="lg:hidden">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Total')}
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {formatCurrency(total)}
          </span>
        </div>
        <Button
          type="submit"
          form="checkout-form"
          disabled={checkoutDisabled}
          className="w-full justify-center"
        >
          {loading ? t('Submitting...') : t('Place order')}
        </Button>
      </MobileFooterBar>

      <Dialog
        open={Boolean(pendingDuplicateOrder)}
        onClose={handleDeclineDuplicateOrder}
        title={t('Duplicate order detected')}
        description={t(
          'An order with this same name and phone number already exists for this pickup window. Do you want to place another order?',
        )}
        variant="center"
      >
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleDeclineDuplicateOrder}
            disabled={loading}
          >
            {t('No')}
          </Button>
          <Button
            type="button"
            onClick={handleConfirmDuplicateOrder}
            disabled={loading}
          >
            {loading ? t('Submitting...') : t('Yes')}
          </Button>
        </div>
      </Dialog>

      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        ref={liveRegionRef}
      />
    </>
  );
};
