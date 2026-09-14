'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  CancelOrderSummary,
  VerifiedOrderEditDetails,
} from '@/lib/orders/cancel';
import type { MenuCategory } from '@/lib/menu';
import { buildLineId, type CartLine } from '@/lib/cart';
import {
  ORDER_EDIT_SESSION_KEY,
  type OrderEditSession,
} from '@/lib/orders/edit-session';
import { useCartStore } from '@/lib/state/cart-store';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { HelperText, Input, Label } from '@/components/ui/input';
import { useTranslations } from '@/components/language-provider';

type Step = 'verify' | 'summary' | 'done';

type CancelClientProps = {
  token: string;
  menu: MenuCategory[];
};

const focusElement = (node: HTMLElement | null | undefined) => {
  if (!node) return;
  node.focus();
};

const buildEditableCart = (
  details: VerifiedOrderEditDetails,
  menu: MenuCategory[],
): CartLine[] => {
  const items = new Map(
    menu.flatMap((category) => category.items ?? []).map((item) => [item.id, item]),
  );
  const merged = new Map<string, CartLine>();

  details.items.forEach((line) => {
    const item = line.itemId ? items.get(line.itemId) : null;
    if (!item || line.quantity < 1) {
      throw new Error('An item in this order is no longer available to edit.');
    }
    const selections = line.selectedOptionValueIds.map((valueId) => {
      const option = item.options?.find((candidate) =>
        candidate.values?.some((value) => value.id === valueId),
      );
      if (!option) {
        throw new Error('An option in this order is no longer available to edit.');
      }
      return { optionId: option.id, valueId };
    });
    const draft = {
      itemId: item.id,
      quantity: line.quantity,
      note: line.note,
      selections,
    };
    const lineId = buildLineId(draft);
    const existing = merged.get(lineId);
    merged.set(lineId, {
      ...draft,
      lineId,
      quantity: (existing?.quantity ?? 0) + line.quantity,
    });
  });

  return Array.from(merged.values());
};

export const CancelClient = ({ token, menu }: CancelClientProps) => {
  const router = useRouter();
  const t = useTranslations();
  const [step, setStep] = useState<Step>('verify');
  const [pickupCode, setPickupCode] = useState('');
  const [summary, setSummary] = useState<CancelOrderSummary | null>(null);
  const [editDetails, setEditDetails] =
    useState<VerifiedOrderEditDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [alreadyCancelled, setAlreadyCancelled] = useState(false);

  const codeInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const primaryActionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (step === 'verify') {
      focusElement(codeInputRef.current);
    } else if (step === 'summary') {
      focusElement(primaryActionRef.current);
    }
  }, [step]);

  useEffect(() => {
    if (error) {
      focusElement(errorRef.current);
    }
  }, [error]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (verifying) return;
    const trimmed = pickupCode.trim();
    if (!trimmed) {
      setError(t('Enter your pickup code to continue.'));
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const response = await fetch('/api/cancel/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pickupCode: trimmed }),
      });
      const payload = await response.json();
      if (!response.ok) {
        const messageKey = payload?.error ?? 'Unable to verify order.';
        throw new Error(messageKey);
      }
      setSummary(payload.data as CancelOrderSummary);
      setEditDetails(payload.edit as VerifiedOrderEditDetails);
      setStep('summary');
    } catch (verifyError) {
      const messageKey =
        verifyError instanceof Error
          ? verifyError.message
          : 'Unable to verify order.';
      setError(t(messageKey));
    } finally {
      setVerifying(false);
    }
  };

  const handleEdit = () => {
    if (!summary || !editDetails) return;
    setError(null);
    try {
      const lines = buildEditableCart(editDetails, menu);
      if (!lines.length) {
        throw new Error('This order has no editable items.');
      }
      const session: OrderEditSession = {
        version: 1,
        orderId: editDetails.orderId,
        eventId: editDetails.eventId,
        token,
        pickupCode: pickupCode.trim(),
        customerName: editDetails.customerName,
        customerEmail: editDetails.customerEmail,
        customerPhone: editDetails.customerPhone,
        notes: editDetails.notes,
        shareWithGroup: editDetails.shareWithGroup,
        lines,
        startedAt: Date.now(),
      };
      window.sessionStorage.setItem(
        ORDER_EDIT_SESSION_KEY,
        JSON.stringify(session),
      );
      useCartStore.getState().replaceLines(editDetails.eventId, lines);
      router.push(
        `/menu?event=${encodeURIComponent(editDetails.eventId)}&editing=1`,
      );
    } catch (editError) {
      setError(
        t(
          editError instanceof Error
            ? editError.message
            : 'Unable to edit order.',
        ),
      );
    }
  };

  const handleConfirm = async () => {
    if (confirming || !summary) return;
    setConfirming(true);
    setError(null);
    try {
      const response = await fetch('/api/cancel/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pickupCode }),
      });
      const payload = await response.json();
      if (!response.ok) {
        const messageKey = payload?.error ?? 'Unable to cancel order.';
        throw new Error(messageKey);
      }
      window.sessionStorage.removeItem(ORDER_EDIT_SESSION_KEY);
      setAlreadyCancelled(Boolean(payload?.alreadyCancelled));
      setStep('done');
    } catch (confirmError) {
      const messageKey =
        confirmError instanceof Error
          ? confirmError.message
          : 'Unable to cancel order.';
      setError(t(messageKey));
    } finally {
      setConfirming(false);
    }
  };

  if (step === 'summary' && summary) {
    return (
      <div className="space-y-6" aria-live="assertive">
        <section className="card space-y-3">
          <header className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Order summary')}
            </p>
            <h1 className="text-2xl font-semibold text-slate-900">
              {t('{{name}}, manage your order', { name: summary.customerName })}
            </h1>
            <p className="text-sm text-slate-600">
              {t('Pickup during {{window}}', { window: summary.pickupWindow })}
            </p>
            {summary.pickupLocation ? (
              <p className="text-sm text-slate-600">
                {t('Pickup location: {{location}}', {
                  location: summary.pickupLocation,
                })}
              </p>
            ) : null}
          </header>
          <div className="space-y-3">
            {summary.items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900">
                      {item.quantity} × {item.name}
                    </p>
                    {item.options.length > 0 && (
                      <ul className="space-y-1 text-sm text-slate-500">
                        {item.options.map((option) => (
                          <li key={option}>{option}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(item.lineTotalCents)}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-base font-semibold text-slate-900">
            <span>{t('Order total')}</span>
            <span>{formatCurrency(summary.totalCents)}</span>
          </div>
          {error ? (
            <p
              ref={errorRef}
              id="cancel-summary-error"
              role="alert"
              tabIndex={-1}
              className="error"
            >
              {error}
            </p>
          ) : (
            <HelperText className="text-sm text-slate-500">
              {t('Cancelling removes the order from the kitchen queue immediately.')}
            </HelperText>
          )}
          <div className="space-y-2">
            <Button
              ref={primaryActionRef}
              type="button"
              className="w-full justify-center"
              disabled={confirming}
              onClick={handleEdit}
            >
              {t('Edit this order')}
            </Button>
            <Button
              type="button"
              variant="danger"
              className="w-full justify-center"
              disabled={confirming}
              onClick={handleConfirm}
            >
              {confirming ? t('Cancelling...') : t('Cancel this order')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-center"
              onClick={() => {
                setStep('verify');
                setSummary(null);
                setEditDetails(null);
              }}
            >
              {t('Keep order')}
            </Button>
          </div>
        </section>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="space-y-6" aria-live="polite">
        <section className="card space-y-3 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Order update')}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            {t('Order cancelled')}
          </h1>
          <p className="text-sm text-slate-600">
            {alreadyCancelled
              ? t(
                  'This order was already cancelled. If that is unexpected, reach out to the kitchen team.',
                )
              : t(
                  'We let the kitchen know and removed your order from the line. If you need anything else, reply to your confirmation email.',
                )}
          </p>
          <Button
            type="button"
            className="mt-4 justify-center"
            onClick={() => router.push('/')}
          >
            {t('Back to home')}
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="card space-y-4">
        <header className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Edit or cancel order')}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            {t('Enter your pickup code')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('We will verify the code before you edit or cancel your order.')}
          </p>
        </header>
        <form className="space-y-4" onSubmit={handleVerify}>
          <div className="space-y-2">
            <Label htmlFor="pickup-code">{t('Pickup code')}</Label>
            <Input
              id="pickup-code"
              ref={codeInputRef}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              placeholder={t('Enter the 3-digit code')}
              value={pickupCode}
              onChange={(event) => setPickupCode(event.target.value)}
              maxLength={8}
              aria-describedby={error ? 'cancel-error' : undefined}
            />
            {error ? (
              <p
                ref={errorRef}
                id="cancel-error"
                role="alert"
                tabIndex={-1}
                className="error"
              >
                {error}
              </p>
            ) : (
              <HelperText className="text-sm text-slate-500">
                {t('You can find this in the confirmation email or text.')}
              </HelperText>
            )}
          </div>
          <Button
            type="submit"
            className="w-full justify-center"
            disabled={verifying}
          >
            {verifying ? t('Checking...') : t('Continue')}
          </Button>
        </form>
      </section>
    </div>
  );
};
