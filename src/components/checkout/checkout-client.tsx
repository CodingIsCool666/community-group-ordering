'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { MenuCategory, MenuItem } from '@/lib/menu';
import {
  CartSelection,
  calculateCartSubtotal,
  calculateLineTotal,
  getScopedCartLines,
  findQuantityViolation,
} from '@/lib/cart';
import { getMinimumQuantity, MINIMUM_QUANTITY_ERROR } from '@/lib/minimum-quantity';
import { useCartStore } from '@/lib/state/cart-store';
import { formatCurrency } from '@/lib/utils';
import { SERVICE_FEE } from '@/lib/config';
import {
  ORDER_EDIT_SESSION_KEY,
  readOrderEditSession,
} from '@/lib/orders/edit-session';
import { useTranslations } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Label, ErrorText, HelperText } from '@/components/ui/input';

type CheckoutFormValues = {
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  notes?: string;
  share_with_group: boolean;
};

type CheckoutClientProps = {
  menu: MenuCategory[];
  eventId: string;
  eventName: string;
  eventPickupWindow: string;
  eventPickupStart: string;
  eventPickupEnd: string;
  editingOrder?: boolean;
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
  editingOrder = false,
}: CheckoutClientProps) => {
  const router = useRouter();
  const t = useTranslations();
  const lines = useCartStore((store) =>
    getScopedCartLines(store, eventId),
  );
  const clear = useCartStore((store) => store.clear);
  const scopeEvent = useCartStore((store) => store.scopeEvent);
  const subtotal = useMemo(
    () => calculateCartSubtotal(menu, { lines }),
    [menu, lines],
  );
  const total = subtotal + SERVICE_FEE;
  const quantityViolation = findQuantityViolation(menu, lines);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scopeEvent(eventId);
  }, [eventId, scopeEvent]);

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
    reset,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    defaultValues: {
      customer_name: '',
      customer_email: '',
      customer_phone: '',
      notes: '',
      share_with_group: true,
    },
  });

  useEffect(() => {
    if (!editingOrder) return;
    const session = readOrderEditSession();
    if (!session || session.eventId !== eventId) {
      setError(t('Your edit session expired. Open the link in your latest email and try again.'));
      return;
    }
    reset({
      customer_name: session.customerName,
      customer_email: session.customerEmail,
      customer_phone: session.customerPhone,
      notes: session.notes,
      share_with_group: session.shareWithGroup,
    });
  }, [editingOrder, eventId, reset, t]);

  const onSubmit = handleSubmit(async (values) => {
    const scopedState = useCartStore.getState();
    const submissionLines = getScopedCartLines(scopedState, eventId);
    const invalidItem = findQuantityViolation(menu, submissionLines);
    if (invalidItem) {
      setError(t(MINIMUM_QUANTITY_ERROR, { item: invalidItem.name, minimum: getMinimumQuantity(invalidItem) }));
      return;
    }
    if (!submissionLines.length) {
      const message = t('Your cart is empty.');
      setError(message);
      toast.error(message);
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
      return;
    }
    const editSession = editingOrder ? readOrderEditSession() : null;
    if (editingOrder && (!editSession || editSession.eventId !== eventId)) {
      const message = t(
        'Your edit session expired. Open the link in your latest email and try again.',
      );
      setError(message);
      toast.error(message);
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
        share_with_group: values.share_with_group,
        items: submissionLines.map((line) => ({
          item_id: line.itemId,
          qty: line.quantity,
          selected_option_value_ids: line.selections.map(
            (selection) => selection.valueId,
          ),
          notes: line.note,
        })),
      };
      const response = await fetch(
        editSession
          ? `/api/orders/${encodeURIComponent(editSession.orderId)}`
          : '/api/orders',
        {
          method: editSession ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            editSession
              ? {
                  ...requestBody,
                  token: editSession.token,
                  pickup_code: editSession.pickupCode,
                }
              : requestBody,
          ),
        },
      );
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(t(payload.errorKey ?? payload.error ?? 'Unable to submit order.', payload.errorParams));
      }
      const payload = await response.json();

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
        if (editSession) {
          sessionStorage.removeItem(ORDER_EDIT_SESSION_KEY);
        }
      }

      clear();
      toast.success(t(editSession ? 'Order updated!' : 'Order placed!'));
      const searchParams = new URLSearchParams();
      if (payload.pickupCode) searchParams.set('code', payload.pickupCode);
      if (payload.orderId) searchParams.set('orderId', payload.orderId);
      searchParams.set('eventName', eventName);
      searchParams.set('pickupWindow', eventPickupWindow);
      searchParams.set('pickupStart', eventPickupStart);
      searchParams.set('pickupEnd', eventPickupEnd);
      if (editSession) searchParams.set('updated', '1');
      const query = searchParams.toString();
      router.push(`/success${query ? `?${query}` : ''}`);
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

  const checkoutDisabled = loading || !lines.length || Boolean(quantityViolation);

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
              {t(editingOrder ? 'Edit order' : 'Checkout')}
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
                {...register('customer_name', { required: true })}
              />
              {errors.customer_name && (
                <ErrorText>{t('Enter your name.')}</ErrorText>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer_email">{t('Email')}</Label>
              <Input
                id="customer_email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className="text-base"
                {...register('customer_email', { required: true })}
              />
              {errors.customer_email && (
                <ErrorText>{t('Enter a valid email address.')}</ErrorText>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer_phone">{t('Phone')}</Label>
              <Input
                id="customer_phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t('Optional')}
                className="text-base"
                {...register('customer_phone')}
              />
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
            <div className="md:col-span-2">
              <label
                htmlFor="share_with_group"
                className="flex min-h-14 cursor-pointer items-start gap-3 rounded-[calc(var(--radius)/1.4)] border border-emerald-200 bg-emerald-50 px-4 py-3 text-left"
              >
                <input
                  id="share_with_group"
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-emerald-700"
                  {...register('share_with_group')}
                />
                <span className="space-y-1">
                  <span className="block text-base font-semibold text-slate-900">
                    {t('Show my first name and dishes to the group')}
                  </span>
                  <span className="block text-sm leading-relaxed text-slate-600">
                    {t(
                      'Your contact details, notes, and allergies always stay private.',
                    )}
                  </span>
                </span>
              </label>
            </div>
          </div>
          {(error || quantityViolation) && (
            <div
              role="alert"
              className="rounded-[calc(var(--radius)/1.4)] border border-rose-200 bg-rose-50 px-4 py-3 text-base text-rose-700"
            >
              {error ?? (quantityViolation && t(MINIMUM_QUANTITY_ERROR, { item: quantityViolation.name, minimum: getMinimumQuantity(quantityViolation) }))}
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
                ? t(editingOrder ? 'Saving...' : 'Submitting...')
                : editingOrder
                  ? t('Save changes ({{total}})', { total: formatCurrency(total) })
                  : t('Place order ({{total}})', { total: formatCurrency(total) })}
            </Button>
          </div>
        </section>
        <aside className="card space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Order summary')}
            </p>
            <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
              {lines.length
                ? t('{{count}} items', { count: lines.length })
                : t('Empty')}
            </span>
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

      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur safe-bottom lg:hidden"
      >
        <div className="mx-auto flex w-full max-w-screen-sm flex-col gap-3">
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
            {loading
              ? t(editingOrder ? 'Saving...' : 'Submitting...')
              : t(editingOrder ? 'Save changes' : 'Place order')}
          </Button>
        </div>
      </div>

      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        ref={liveRegionRef}
      />
    </>
  );
};
