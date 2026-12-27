'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { MenuCategory, MenuItem } from '@/lib/menu';
import { calculateCartSubtotal, calculateLineTotal, getScopedCartLines } from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';
import { formatCurrency } from '@/lib/utils';
import Button from '@/components/ui/button';
import { type Translator, getLineSelectionLabels } from './menu-helpers';
import { type ItemAvailability, availableToAdd, findUnavailableItem } from './use-availability';

type CartContentProps = {
  menu: MenuCategory[];
  orderingEnabled: boolean;
  layout: 'drawer' | 'sheet';
  onClose?: () => void;
  t: Translator;
  eventId?: string | null;
  availability: ItemAvailability | null;
  availabilityReady: boolean;
  refreshAvailability: () => Promise<ItemAvailability | null>;
};

export const CartContent = ({
  menu,
  orderingEnabled,
  layout,
  onClose,
  t,
  eventId,
  availability,
  availabilityReady,
  refreshAvailability,
}: CartContentProps) => {
  const lines = useCartStore((store) => getScopedCartLines(store, eventId));
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const updateQuantity = useCartStore((store) => store.updateQuantity);
  const removeLine = useCartStore((store) => store.removeLine);
  const clear = useCartStore((store) => store.clear);

  const subtotal = useMemo(
    () => calculateCartSubtotal(menu, { lines }),
    [menu, lines],
  );

  const unavailableItemId = availability ? findUnavailableItem(availability, lines) : undefined;
  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);
  const checkoutDisabled = !orderingEnabled || !lines.length || !availabilityReady || Boolean(unavailableItemId) || checking;
  const checkoutHref = eventId
    ? `/checkout?event=${encodeURIComponent(eventId)}`
    : '/checkout';

  const menuIndex = useMemo(() => {
    const map = new Map<string, MenuItem>();
    menu.forEach((category) => {
      (category.items ?? []).forEach((item) => {
        map.set(item.id, item);
      });
    });
    return map;
  }, [menu]);

  return (
    <div className="flex flex-col [overflow-wrap:anywhere]">
      <header className="flex items-center justify-between gap-2">
        <div>
          {layout === 'drawer' && <h2 className="flex items-center gap-2 text-xl font-bold"><ShoppingBag size={21} aria-hidden="true" />{t('Your cart')}</h2>}
          {!!lines.length && (
            <p className="mt-1 text-sm text-slate-600">
              {itemCount} {itemCount === 1 ? t('item') : t('items')}
            </p>
          )}
        </div>
        {layout === 'sheet' && onClose && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t('Close cart')}
            className="absolute right-4 top-3 bg-slate-100"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </header>
      <div className="divide-y divide-slate-200">
        {lines.length === 0 ? (
          <div className="pt-6 pb-2 text-[.9375rem] text-slate-600">
            {t('No items yet. Add dishes from the menu.')}
          </div>
        ) : (
          lines.map((line) => {
            const item = menuIndex.get(line.itemId);
            const lineTotal = calculateLineTotal(menu, line);
            const selectionLabels = item ? getLineSelectionLabels(item, line.selections) : [];
            return (
              <div key={line.lineId} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-base font-semibold text-balance text-slate-900 [word-break:keep-all] [overflow-wrap:anywhere]">
                      {line.quantity} {'×'} {item?.name ?? t('Item unavailable')}
                    </p>
                    {selectionLabels.length > 0 && (
                      <ul className="space-y-1 text-sm text-slate-500">
                        {selectionLabels.map((label) => (
                          <li key={label}>{label}</li>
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
                    {item ? formatCurrency(lineTotal) : '—'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500 sm:justify-between">
                  <div className="stepper">
                    <Button
                      variant="plain"
                      size="icon"
                      aria-label={t('Decrease quantity')}
                      disabled={line.quantity <= 1}
                      onClick={() => updateQuantity(line.lineId, line.quantity - 1)}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span key={line.quantity} className="menu-value-update text-base text-slate-900">
                      {line.quantity}
                    </span>
                    <Button
                      variant="plain"
                      size="icon"
                      aria-label={t('Increase quantity')}
                      disabled={!item || !orderingEnabled || !availabilityReady || availableToAdd(availability, lines, line.itemId) < 1}
                      onClick={() => updateQuantity(line.lineId, line.quantity + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.lineId)}
                    aria-label={t('Remove')}
                    className="ml-auto grid size-11 place-items-center rounded-full text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="sticky bottom-0 mt-2 space-y-4 border-t border-slate-200 bg-white/95 pt-4 backdrop-blur-xl">
        {unavailableItemId && (
          <p role="alert" className="text-sm font-medium text-rose-700">
            {t('{{item}} is no longer available in the quantity selected. Please update your cart.', { item: menuIndex.get(unavailableItemId)?.name ?? t('Item unavailable') })}
          </p>
        )}
        <div className="flex justify-between text-base font-semibold">
          <span className="text-slate-600">{t('Subtotal')}</span>
          <span className="text-slate-900">{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <Button
            disabled={checkoutDisabled}
            onClick={async () => {
              if (checkoutDisabled) return;
              setChecking(true);
              try {
                const latest = await refreshAvailability();
                if (!latest) {
                  toast.error(t('We could not check item availability. Please try again.'));
                  return;
                }
                const currentLines = getScopedCartLines(useCartStore.getState(), eventId);
                if (!currentLines.length) return;
                const invalidId = findUnavailableItem(latest, currentLines);
                if (invalidId) {
                  toast.error(t('{{item}} is no longer available in the quantity selected. Please update your cart.', { item: menuIndex.get(invalidId)?.name ?? t('Item unavailable') }));
                  return;
                }
                onClose?.();
                router.push(checkoutHref);
              } finally {
                setChecking(false);
              }
            }}
            className="w-full justify-center"
          >
            {!orderingEnabled ? t('Ordering closed') : checking ? t('Checking availability') : t('Go to checkout')}
          </Button>
          {lines.length > 0 && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                if (window.confirm(t('Clear all items from your cart?'))) {
                  clear();
                }
              }}
              className="w-full justify-center border-transparent bg-transparent py-2 text-sm text-slate-600"
            >
              {t('Clear cart')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
