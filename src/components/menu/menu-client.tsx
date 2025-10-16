'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { MenuCategory, MenuItem, MenuOption } from '@/lib/menu';
import { formatCurrency } from '@/lib/utils';
import {
  CartSelection,
  calculateCartSubtotal,
  calculateLineTotal,
} from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';

type MenuClientProps = {
  menu: MenuCategory[];
  orderingEnabled: boolean;
};

type ComposerState = {
  item: MenuItem;
  categoryName: string;
} | null;

const getDefaultSelections = (item: MenuItem) => {
  const initial: Record<string, Set<string>> = {};
  item.options?.forEach((option) => {
    if (option.required && option.type === 'SINGLE' && option.values?.length) {
      initial[option.id] = new Set([option.values[0].id]);
    } else {
      initial[option.id] = new Set();
    }
  });
  return initial;
};

const optionSelectionsToList = (selections: Record<string, Set<string>>) =>
  Object.entries(selections).flatMap<CartSelection>(([optionId, values]) =>
    Array.from(values).map((valueId) => ({ optionId, valueId })),
  );

const MenuComposerModal = ({
  item,
  onDismiss,
  orderingEnabled,
}: {
  item: MenuItem;
  onDismiss: () => void;
  orderingEnabled: boolean;
}) => {
  const addLine = useCartStore((store) => store.addLine);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [selectionState, setSelectionState] = useState<Record<string, Set<string>>>(
    () => getDefaultSelections(item),
  );

  const toggleValue = (option: MenuOption, valueId: string) => {
    setSelectionState((prev) => {
      const next = new Map<string, Set<string>>(
        Object.entries(prev).map(([id, valueSet]) => [id, new Set(valueSet)]),
      );
      const current = next.get(option.id) ?? new Set<string>();
      if (option.type === 'SINGLE') {
        current.clear();
        current.add(valueId);
      } else if (current.has(valueId)) {
        current.delete(valueId);
      } else {
        current.add(valueId);
      }
      next.set(option.id, current);
      return Object.fromEntries(next.entries());
    });
  };

  const cartSelections = useMemo(
    () => optionSelectionsToList(selectionState),
    [selectionState],
  );

  const modifierTotal = useMemo(() => {
    return cartSelections.reduce((sum, selection) => {
      const option = item.options?.find((opt) => opt.id === selection.optionId);
      const value = option?.values?.find((entry) => entry.id === selection.valueId);
      return sum + (value?.price_delta_cents ?? 0);
    }, 0);
  }, [cartSelections, item.options]);

  const itemTotal = item.price_cents + modifierTotal;

  const isValid = useMemo(() => {
    return (item.options ?? []).every((option) => {
      const selected = selectionState[option.id];
      if (option.required) {
        return selected && selected.size > 0;
      }
      if (option.type === 'SINGLE' && selected && selected.size > 1) {
        return false;
      }
      return true;
    });
  }, [item.options, selectionState]);

  const addToCart = () => {
    if (!isValid) return;
    addLine({
      itemId: item.id,
      quantity,
      note: note.trim() ? note.trim() : undefined,
      selections: cartSelections,
    });
    onDismiss();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 px-4 py-6">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Customize order
            </p>
            <div className="flex items-start gap-4">
              {item.image_url && (
                <Image
                  src={item.image_url}
                  alt={item.name}
                  width={96}
                  height={96}
                  className="h-24 w-24 rounded-2xl object-cover"
                />
              )}
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-slate-900">{item.name}</h2>
                {item.description && (
                  <p className="text-sm text-slate-600">{item.description}</p>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close"
            className="rounded-full border border-slate-200 px-3 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {item.options?.map((option) => {
            const selected = selectionState[option.id] ?? new Set<string>();
            return (
              <div
                key={option.id}
                className="rounded-2xl border border-slate-200 px-4 py-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {option.name}
                    </p>
                    <p className="text-xs uppercase tracking-wide text-slate-500">
                      {option.type === 'SINGLE' ? 'Choose one' : 'Choose any'}
                      {option.required ? ' - Required' : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {option.values?.map((value) => (
                    <label
                      key={value.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 hover:border-slate-400"
                    >
                      <div className="flex items-center gap-3">
                        {option.type === 'SINGLE' ? (
                          <input
                            type="radio"
                            className="h-4 w-4"
                            checked={selected.has(value.id)}
                            onChange={() => toggleValue(option, value.id)}
                          />
                        ) : (
                          <input
                            type="checkbox"
                            className="h-4 w-4"
                            checked={selected.has(value.id)}
                            onChange={() => toggleValue(option, value.id)}
                          />
                        )}
                        <span className="text-sm font-medium text-slate-800">
                          {value.label}
                        </span>
                      </div>
                      {value.price_delta_cents ? (
                        <span className="text-xs font-semibold text-slate-500">
                          +{formatCurrency(value.price_delta_cents)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Included</span>
                      )}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Quantity
            </label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(event) => setQuantity(Math.max(1, Number(event.target.value)))}
              className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Pickup note
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Allergy note, utensil request..."
            />
          </div>
          <div className="space-y-2">
            <button
              type="button"
              disabled={!orderingEnabled || !isValid}
              onClick={addToCart}
              className="w-full rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {orderingEnabled
                ? `Add ${formatCurrency(itemTotal * quantity)}`
                : 'Ordering closed'}
            </button>
            {!orderingEnabled && (
              <p className="text-center text-xs text-slate-500">
                Please wait for the next ordering window to add items to your cart.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const CartSummary = ({
  menu,
  orderingEnabled,
}: {
  menu: MenuCategory[];
  orderingEnabled: boolean;
}) => {
  const lines = useCartStore((store) => store.lines);
  const removeLine = useCartStore((store) => store.removeLine);
  const updateQuantity = useCartStore((store) => store.updateQuantity);

  const subtotal = calculateCartSubtotal(menu, { lines });

  if (lines.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 px-5 py-6 text-sm text-slate-500">
        Cart is empty. Add items to begin checkout.
      </div>
    );
  }

  const findMenuItem = (itemId: string) => {
    for (const category of menu) {
      const match = (category.items ?? []).find((item) => item.id === itemId);
      if (match) return match;
    }
    return undefined;
  };

  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            Cart
          </p>
          <h2 className="text-xl font-bold text-slate-900">
            {lines.length} line{lines.length === 1 ? '' : 's'}
          </h2>
        </div>
        {orderingEnabled ? (
          <Link
            href="/checkout"
            className="inline-flex items-center justify-center rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-slate-800"
          >
            Review checkout
          </Link>
        ) : (
          <div className="space-y-1 text-right text-xs text-slate-500">
            <p className="font-semibold uppercase tracking-[0.2em] text-orange-600">
              Ordering closed
            </p>
            <p>We’ll unlock checkout once the next ordering window opens.</p>
          </div>
        )}
      </div>
      <div className="space-y-3">
        {lines.map((line) => {
          const menuItem = findMenuItem(line.itemId);
          if (!menuItem) return null;
          const lineTotal = calculateLineTotal(menu, line);
          const selectionLabels = line.selections
            .map((selection) => {
              const option = menuItem.options?.find(
                (opt) => opt.id === selection.optionId,
              );
              const value = option?.values?.find(
                (entry) => entry.id === selection.valueId,
              );
              return value ? `${option?.name}: ${value.label}` : null;
            })
            .filter(Boolean)
            .join(', ');

          return (
            <div
              key={line.lineId}
              className="rounded-xl border border-slate-200 px-4 py-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {line.quantity} x {menuItem.name}
                  </p>
                  {selectionLabels && (
                    <p className="text-xs text-slate-500">{selectionLabels}</p>
                  )}
                  {line.note && (
                    <p className="text-xs italic text-slate-500">
                      Note: {line.note}
                    </p>
                  )}
              </div>
                <button
                  type="button"
                  onClick={() => removeLine(line.lineId)}
                  className="text-xs font-semibold uppercase tracking-wide text-slate-400 hover:text-red-500"
                >
                  Remove
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <label className="text-xs uppercase tracking-wide text-slate-500">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(event) =>
                      updateQuantity(line.lineId, Number(event.target.value))
                    }
                    className="w-16 rounded border border-slate-200 px-2 py-1"
                  />
                </div>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(lineTotal)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-base font-semibold">
        <span>Subtotal</span>
        <span>{formatCurrency(subtotal)}</span>
      </div>
    </div>
  );
};

export const MenuClient = ({ menu, orderingEnabled }: MenuClientProps) => {
  const [composer, setComposer] = useState<ComposerState>(null);

  const categories = useMemo(
    () =>
      menu.map((category) => ({
        ...category,
        items: (category.items ?? []).filter((item) => item.active),
      })),
    [menu],
  );

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          {categories.map((category) => (
            <div key={category.id} className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                  {category.name}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {category.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setComposer({ item, categoryName: category.name })}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-slate-400 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
                  >
                    <div className="flex items-start gap-4">
                      {item.image_url && (
                        <Image
                          src={item.image_url}
                          alt={item.name}
                          width={96}
                          height={96}
                          className="h-24 w-24 flex-shrink-0 rounded-2xl object-cover"
                        />
                      )}
                      <div className="flex flex-1 flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-base font-semibold text-slate-900">
                              {item.name}
                            </p>
                            {item.description && (
                              <p className="mt-1 text-sm text-slate-600">
                                {item.description}
                              </p>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-800">
                            {formatCurrency(item.price_cents)}
                          </p>
                        </div>
                        {item.options && item.options.length > 0 && (
                          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                            {item.options.length} option
                            {item.options.length === 1 ? '' : 's'}
                          </p>
                        )}
                        {!orderingEnabled && (
                          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">
                            Ordering closed
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <CartSummary menu={menu} orderingEnabled={orderingEnabled} />
      </div>
      {composer && (
        <MenuComposerModal
          item={composer.item}
          orderingEnabled={orderingEnabled}
          onDismiss={() => setComposer(null)}
        />
      )}
    </>
  );
};
