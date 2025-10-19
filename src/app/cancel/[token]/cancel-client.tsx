'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CancelOrderSummary } from '@/lib/orders/cancel';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { HelperText, Input, Label } from '@/components/ui/input';

type Step = 'verify' | 'summary' | 'done';

type CancelClientProps = {
  token: string;
};

const focusElement = (node: HTMLElement | null | undefined) => {
  if (!node) return;
  node.focus();
};

export const CancelClient = ({ token }: CancelClientProps) => {
  const router = useRouter();
  const [step, setStep] = useState<Step>('verify');
  const [pickupCode, setPickupCode] = useState('');
  const [summary, setSummary] = useState<CancelOrderSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [alreadyCancelled, setAlreadyCancelled] = useState(false);

  const codeInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (step === 'verify') {
      focusElement(codeInputRef.current);
    } else if (step === 'summary') {
      focusElement(cancelButtonRef.current);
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
      setError('Enter your pickup code to continue.');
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
        throw new Error(payload?.error ?? 'Unable to verify order.');
      }
      setSummary(payload.data as CancelOrderSummary);
      setStep('summary');
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : 'Unable to verify order.',
      );
    } finally {
      setVerifying(false);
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
        throw new Error(payload?.error ?? 'Unable to cancel order.');
      }
      setAlreadyCancelled(Boolean(payload?.alreadyCancelled));
      setStep('done');
    } catch (confirmError) {
      setError(
        confirmError instanceof Error
          ? confirmError.message
          : 'Unable to cancel order.',
      );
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
              Order summary
            </p>
            <h1 className="text-2xl font-semibold text-slate-900">
              {summary.customerName}, ready to cancel?
            </h1>
            <p className="text-sm text-slate-600">
              Pickup during {summary.pickupWindow}
            </p>
            {summary.pickupLocation ? (
              <p className="text-sm text-slate-600">
                Pickup location: {summary.pickupLocation}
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
            <span>Order total</span>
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
              Cancelling removes the order from the kitchen queue immediately.
            </HelperText>
          )}
          <div className="space-y-2">
            <Button
              ref={cancelButtonRef}
              type="button"
              variant="danger"
              className="w-full justify-center"
              disabled={confirming}
              onClick={handleConfirm}
            >
              {confirming ? 'Cancelling...' : 'Cancel this order'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-center"
              onClick={() => {
                setStep('verify');
                setSummary(null);
              }}
            >
              Keep order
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
            Order update
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            Order cancelled
          </h1>
          <p className="text-sm text-slate-600">
            {alreadyCancelled
              ? 'This order was already cancelled. If that is unexpected, reach out to the kitchen team.'
              : 'We let the kitchen know and removed your order from the line. If you need anything else, reply to your confirmation email.'}
          </p>
          <Button
            type="button"
            className="mt-4 justify-center"
            onClick={() => router.push('/')}
          >
            Back to home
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
            Cancel order
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            Enter your pickup code
          </h1>
          <p className="text-sm text-slate-600">
            We will verify the code before showing your order details.
          </p>
        </header>
        <form className="space-y-4" onSubmit={handleVerify}>
          <div className="space-y-2">
            <Label htmlFor="pickup-code">Pickup code</Label>
            <Input
              id="pickup-code"
              ref={codeInputRef}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              placeholder="Enter the 3-digit code"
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
                You can find this in the confirmation email or text.
              </HelperText>
            )}
          </div>
          <Button
            type="submit"
            className="w-full justify-center"
            disabled={verifying}
          >
            {verifying ? 'Checking...' : 'Continue'}
          </Button>
        </form>
      </section>
    </div>
  );
};
