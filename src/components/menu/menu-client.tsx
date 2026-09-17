'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Minus, Plus, ShoppingCart, UsersRound, X } from 'lucide-react';
import { toast } from 'sonner';
import type { MenuCategory, MenuItem, MenuOption } from '@/lib/menu';
import { cn, formatCurrency } from '@/lib/utils';
import {
  CartSelection,
  calculateCartSubtotal,
  calculateLineTotal,
  findQuantityViolation,
  getScopedCartLines,
} from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';
import Button from '@/components/ui/button';
import { buttonClasses } from '@/components/ui/button-classes';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { HelperText, Label, ErrorText, Textarea } from '@/components/ui/input';
import { useTranslations } from '@/components/language-provider';
import { StickyFooterPortal } from '@/components/layout/StickyFooterPortal';
import {
  getMinimumQuantity,
  meetsMinimumQuantity,
  MINIMUM_QUANTITY_ERROR,
} from '@/lib/minimum-quantity';
import { GroupActivityPreview } from '@/components/group-activity/group-activity-preview';
import { useGroupActivity } from '@/components/group-activity/use-group-activity';
import {
  getPopularItemIds,
  type PublicGroupActivity,
} from '@/lib/group-activity';

type MenuClientProps = {
  menu: MenuCategory[];
  orderingEnabled: boolean;
  eventId?: string | null;
  initialActivity?: PublicGroupActivity | null;
  editingOrder?: boolean;
};

type ComposerState = {
  item: MenuItem;
  categoryName: string;
} | null;

type SelectionState = Record<string, Set<string>>;

type Translator = ReturnType<typeof useTranslations>;

const useMediaQuery = (query: string) => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia(query);
    const handleChange = () => setMatches(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
};

const createInitialSelections = (item: MenuItem): SelectionState => {
  const initial: SelectionState = {};
  (item.options ?? []).forEach((option) => {
    initial[option.id] = new Set<string>();
  });
  return initial;
};

const selectionStateToList = (state: SelectionState): CartSelection[] =>
  Object.entries(state).flatMap<CartSelection>(([optionId, values]) =>
    Array.from(values).map((valueId) => ({ optionId, valueId })),
  );

const getOption = (item: MenuItem, optionId: string) =>
  item.options?.find((option) => option.id === optionId);

const getOptionValue = (option: MenuOption | undefined, valueId: string) =>
  option?.values?.find((value) => value.id === valueId);

const getModifierTotal = (item: MenuItem, selections: CartSelection[]) =>
  selections.reduce((sum, selection) => {
    const option = getOption(item, selection.optionId);
    const value = getOptionValue(option, selection.valueId);
    return sum + (value?.price_delta_cents ?? 0);
  }, 0);

const getSelectionSummary = (item: MenuItem, state: SelectionState) => {
  const summary: { id: string; label: string }[] = [];
  (item.options ?? []).forEach((option) => {
    const selected = state[option.id];
    if (!selected || selected.size === 0) return;
    selected.forEach((valueId) => {
      const value = getOptionValue(option, valueId);
      if (!value) return;
      summary.push({
        id: `${option.id}-${valueId}`,
        label: `${option.name}: ${value.label}`,
      });
    });
  });
  return summary;
};

const getLineSelectionLabels = (
  item: MenuItem | undefined,
  selections: CartSelection[],
) => {
  if (!item) return [];
  return selections
    .map((selection) => {
      const option = getOption(item, selection.optionId);
      const value = getOptionValue(option, selection.valueId);
      if (!option || !value) return null;
      return `${option.name}: ${value.label}`;
    })
    .filter((label): label is string => Boolean(label));
};

const isSelectionValid = (item: MenuItem, state: SelectionState) =>
  (item.options ?? []).every((option) => {
    const selected = state[option.id];
    if (option.required) {
      return selected && selected.size > 0;
    }
    return true;
  });

const formatDelta = (delta: number | null | undefined, t: Translator) => {
  if (!delta) return t('Included');
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(delta))}`;
};

const MenuItemCard = ({
  item,
  categoryName,
  orderingEnabled,
  orderedCount,
  popular,
  onSelect,
  t,
}: {
  item: MenuItem;
  categoryName: string;
  orderingEnabled: boolean;
  orderedCount: number;
  popular: boolean;
  onSelect: () => void;
  t: Translator;
}) => {
  const minimum = getMinimumQuantity(item);
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!orderingEnabled}
      aria-label={t('Choose {{item}}', { item: item.name })}
      aria-describedby={`${item.id}-price${minimum > 1 ? ` ${item.id}-minimum-preview` : ''}`}
      className="group flex w-full items-start gap-4 border-b border-slate-200 bg-white py-5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed sm:h-full sm:flex-col-reverse sm:justify-end sm:overflow-hidden sm:rounded-[var(--radius)] sm:border sm:p-4"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-full">
        <span className="hidden text-sm text-slate-500 sm:block">
          {categoryName}
        </span>
        <span className="text-base font-semibold leading-snug text-slate-900 sm:text-lg">
          {item.name}
        </span>
        <span id={`${item.id}-price`} className="text-base font-medium text-slate-900">
          {formatCurrency(item.price_cents)}
        </span>
        {item.description ? (
          <span className="line-clamp-2 text-base leading-snug text-slate-500">
            {item.description}
          </span>
        ) : null}
        {minimum > 1 ? (
          <span id={`${item.id}-minimum-preview`} className="text-sm font-medium text-[var(--primary)]">
            {t('Minimum {{count}} per selection', { count: minimum })}
          </span>
        ) : null}
        {orderedCount > 0 ? (
          <span
            className={cn(
              'inline-flex w-fit items-center gap-1 text-sm font-medium',
              popular ? 'text-amber-800' : 'text-emerald-800',
            )}
          >
            {popular ? (
              <Flame className="h-4 w-4" aria-hidden="true" />
            ) : (
              <UsersRound className="h-4 w-4" aria-hidden="true" />
            )}
            {popular ? `${t('Popular')} · ` : ''}
            {t('{{count}} ordered already', { count: orderedCount })}
          </span>
        ) : null}
        {!orderingEnabled ? (
          <span className="text-sm text-slate-500">{t('Ordering closed')}</span>
        ) : null}
      </span>
      <span className="relative block h-28 w-28 shrink-0 sm:aspect-[4/3] sm:h-auto sm:w-full">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt=""
            fill
            className="rounded-[var(--radius)] object-cover"
            sizes="(max-width: 639px) 112px, (max-width: 1023px) 45vw, 320px"
          />
        ) : (
          <span aria-hidden="true" className="flex h-full w-full items-center justify-center rounded-[var(--radius)] bg-[var(--muted)] text-lg font-medium text-slate-500">
            {item.name.slice(0, 2)}
          </span>
        )}
        {orderingEnabled ? (
          <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900 shadow-md group-hover:bg-slate-100">
            <Plus className="h-5 w-5" />
          </span>
        ) : null}
      </span>
    </button>
  );
};

type MenuComposerProps = {
  composer: ComposerState;
  orderingEnabled: boolean;
  onClose: () => void;
  onAdd: (payload: {
    item: MenuItem;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => void;
  isDesktop: boolean;
  t: Translator;
};

const MenuComposer = ({
  composer,
  orderingEnabled,
  onClose,
  onAdd,
  isDesktop,
  t,
}: MenuComposerProps) => {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [selectionState, setSelectionState] = useState<SelectionState>({}); // will be reset below

  useEffect(() => {
    if (!composer?.item) return;
    setSelectionState(createInitialSelections(composer.item));
    setQuantity(getMinimumQuantity(composer.item));
    setNote('');
  }, [composer]);

  const item = composer?.item ?? null;

  const selectionsList = useMemo(() => {
    if (!item) return [];
    return selectionStateToList(selectionState);
  }, [item, selectionState]);

  const modifierTotal = useMemo(() => {
    if (!item) return 0;
    return getModifierTotal(item, selectionsList);
  }, [item, selectionsList]);

  const unitPrice = item ? item.price_cents + modifierTotal : 0;
  const minimum = item ? getMinimumQuantity(item) : 1;
  const quantityValid = item ? meetsMinimumQuantity(item, quantity) : false;
  const lineTotal = unitPrice * quantity;
  const selectionSummary = useMemo(() => {
    if (!item) return [];
    return getSelectionSummary(item, selectionState);
  }, [item, selectionState]);
  const valid = useMemo(
    () => (item ? isSelectionValid(item, selectionState) : false),
    [item, selectionState],
  );
  const noteId = item ? `${item.id}-note` : 'note-field';

  if (!composer || !item) return null;

  const toggleValue = (option: MenuOption, valueId: string) => {
    setSelectionState((prev) => {
      const next = new Map<string, Set<string>>(
        Object.entries(prev).map(([id, values]) => [id, new Set(values)]),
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

  const handleAdd = () => {
    if (!valid || !quantityValid || !orderingEnabled) return;
    const payload = {
      item,
      quantity,
      note: note.trim() ? note.trim() : undefined,
      selections: selectionsList,
    };
    Promise.resolve(onAdd(payload)).then(() => {
      onClose();
    });
  };

  return (
    <Dialog
      key={item.id}
      open={Boolean(composer)}
      onClose={onClose}
      variant={isDesktop ? 'center' : 'bottom'}
      title={<span className="block pr-12">{item.name}</span>}
      description={item.description ? <span className="block pr-12">{item.description}</span> : undefined}
      className="space-y-4 px-4 pb-5 pt-4 text-base sm:space-y-5 sm:px-6 sm:pb-6"
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={onClose}
        aria-label={t('Close composer')}
        className="absolute right-4 top-4"
      >
        <X className="h-4 w-4" />
      </Button>
      {item.image_url && (
        <div className="relative aspect-[4/3] w-full max-h-56 overflow-hidden rounded-[calc(var(--radius)/1.2)] sm:max-h-none">
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            className="h-full w-full object-cover"
            sizes="(max-width: 640px) 100vw, 640px"
            priority={false}
          />
        </div>
      )}
      {minimum > 1 ? (
        <p id={`${item.id}-minimum`} className="rounded-[var(--radius)] bg-blue-50 px-3 py-3 text-base text-blue-900">
          {t('Order at least {{count}} of this item per selection.', { count: minimum })}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] bg-slate-50 px-3 py-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {composer.categoryName}
          </p>
          <p className="text-sm text-slate-600 sm:text-base">
            {t('Base price {{price}}', { price: formatCurrency(item.price_cents) })}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Decrease quantity')}
            disabled={quantity <= 1}
            onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span aria-live="polite" className="min-w-6 text-center text-base font-semibold text-slate-900">
            {quantity}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Increase quantity')}
            onClick={() => setQuantity((prev) => Math.min(2147483647, prev + 1))}
            disabled={quantity >= 2147483647}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {(item.options ?? []).map((option) => (
        <div key={option.id} className="space-y-3">
          <div className="flex items-start justify-between">
            <Label className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
              {option.name}
            </Label>
            <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
              {option.required ? t('Required') : t('Optional')}
            </span>
          </div>
          <div className="space-y-2">
            {option.values?.map((value) => {
              const selected = selectionState[option.id]?.has(value.id);
              const inputId = `${option.id}-${value.id}`;
              return (
                <label
                  key={value.id}
                  htmlFor={inputId}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2.5 rounded-[calc(var(--radius)/1.5)] border px-3.5 py-2.5 text-sm transition sm:gap-3 sm:px-4 sm:py-3 sm:text-base',
                    selected
                      ? 'border-slate-900 bg-slate-900/5'
                      : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <div className="flex flex-col">
                   <span className="font-semibold text-slate-900">
                     {value.label}
                   </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 sm:text-sm">
                      {formatDelta(value.price_delta_cents, t)}
                    </span>
                    <input
                      id={inputId}
                      type={option.type === 'SINGLE' ? 'radio' : 'checkbox'}
                      name={option.id}
                      checked={Boolean(selected)}
                      aria-required={option.required}
                      onChange={() => toggleValue(option, value.id)}
                      className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                    />
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      {selectionSummary.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectionSummary.map((entry) => (
            <span
              key={entry.id}
              className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 sm:px-3 sm:py-1 sm:text-sm"
            >
              {entry.label}
            </span>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <Label
          htmlFor={noteId}
          className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500"
        >
          {t('Special instructions')}
        </Label>
        <Textarea
          id={noteId}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={280}
          placeholder={t('Allergies or packing preferences?')}
        />
        <HelperText className="text-sm text-slate-500">
          {t('Optional. We will do our best to accommodate requests.')}
        </HelperText>
      </div>
      {(!valid || !quantityValid || !orderingEnabled) && (
        <div role="alert">
          <ErrorText className="text-sm">
            {!orderingEnabled
              ? t('Ordering is closed for this window.')
              : !quantityValid
                ? t(MINIMUM_QUANTITY_ERROR, { item: item.name, minimum })
                : t('Select required options to continue.')}
          </ErrorText>
        </div>
      )}
      <div
        className={cn(
          'mt-4 flex items-center justify-between gap-4 border-t border-slate-200 pt-4',
          isDesktop
            ? ''
            : 'sticky bottom-0 left-0 right-0 -mx-4 bg-white px-4 py-3 shadow-[var(--shadow-pop)] sm:-mx-6 sm:px-6 sm:py-4',
        )}
      >
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
            {t('Total')}
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {formatCurrency(lineTotal)}
          </span>
        </div>
        <Button
          onClick={handleAdd}
          disabled={!valid || !quantityValid || !orderingEnabled}
          aria-describedby={minimum > 1 ? `${item.id}-minimum` : undefined}
          className="flex-1 justify-center"
        >
          {orderingEnabled ? t('Add to cart') : t('Ordering closed')}
        </Button>
      </div>
    </Dialog>
  );
};

type CartContentProps = {
  menu: MenuCategory[];
  orderingEnabled: boolean;
  layout: 'drawer' | 'sheet';
  onClose?: () => void;
  t: Translator;
  eventId?: string | null;
  editingOrder?: boolean;
};

const CartContent = ({
  menu,
  orderingEnabled,
  layout,
  onClose,
  t,
  eventId,
  editingOrder = false,
}: CartContentProps) => {
  const lines = useCartStore((store) =>
    getScopedCartLines(store, eventId),
  );
  const updateQuantity = useCartStore((store) => store.updateQuantity);
  const removeLine = useCartStore((store) => store.removeLine);
  const clear = useCartStore((store) => store.clear);

  const subtotal = useMemo(
    () => calculateCartSubtotal(menu, { lines }),
    [menu, lines],
  );

  const quantityViolation = findQuantityViolation(menu, lines);
  const itemCount = lines.reduce((count, line) => count + line.quantity, 0);
  const checkoutDisabled = !orderingEnabled || !lines.length || Boolean(quantityViolation);
  const checkoutHref = eventId
    ? `/checkout?event=${encodeURIComponent(eventId)}${editingOrder ? '&editing=1' : ''}`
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
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-2">
        <div>
          {layout === 'drawer' ? (
            <p className="text-base font-semibold text-slate-900">{t('Your cart')}</p>
          ) : null}
          <p className="text-base text-slate-500">
            {lines.length
              ? `${itemCount} ${itemCount === 1 ? t('item') : t('items')}`
              : t('Build your order to checkout.')}
          </p>
        </div>
        {layout === 'sheet' && onClose && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t('Close cart')}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </header>
      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {lines.length === 0 ? (
          <div className="rounded-[calc(var(--radius)/1.4)] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-base text-slate-500">
            {t('No items yet. Add dishes from the menu.')}
          </div>
        ) : (
          lines.map((line) => {
            const item = menuIndex.get(line.itemId);
            if (!item) return null;
            const lineTotal = calculateLineTotal(menu, line);
            const selectionLabels = getLineSelectionLabels(item, line.selections);
            const minimum = getMinimumQuantity(item);
            return (
              <Card
                key={line.lineId}
                padding="sm"
                className="border border-slate-200 bg-white shadow-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-base font-semibold text-slate-900">
                      {line.quantity} {'×'} {item.name}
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
                    {minimum > 1 ? (
                      <p className={cn('text-sm', line.quantity < minimum ? 'text-rose-700' : 'text-slate-500')}>
                        {t('Minimum {{count}} per selection', { count: minimum })}
                      </p>
                    ) : null}
                  </div>
                  <span className="text-base font-semibold text-slate-900">
                    {formatCurrency(lineTotal)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500 sm:justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                      {t('Qty')}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t('Decrease quantity')}
                        disabled={line.quantity <= minimum}
                        onClick={() => updateQuantity(line.lineId, Math.max(minimum, line.quantity - 1))}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-10 text-center text-base font-semibold text-slate-900">
                        {line.quantity}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t('Increase quantity')}
                        disabled={line.quantity >= 2147483647}
                        onClick={() => updateQuantity(line.lineId, Math.max(minimum, line.quantity + 1))}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.lineId)}
                    className={buttonClasses({
                      variant: 'ghost',
                      size: 'sm',
                      className:
                        'ml-auto justify-center border-slate-200 text-slate-600 hover:border-rose-200 hover:text-rose-600',
                    })}
                  >
                    {t('Remove')}
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>
      <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
        {quantityViolation ? (
          <div role="alert">
            <ErrorText>
              {t(MINIMUM_QUANTITY_ERROR, {
                item: quantityViolation.name,
                minimum: getMinimumQuantity(quantityViolation),
              })}
            </ErrorText>
          </div>
        ) : null}
        <div className="flex justify-between text-base font-semibold">
          <span className="text-slate-600">{t('Subtotal')}</span>
          <span className="text-slate-900">{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={checkoutDisabled ? '#' : checkoutHref}
            onClick={(event) => {
              if (checkoutDisabled) {
                event.preventDefault();
              } else {
                onClose?.();
              }
            }}
            tabIndex={checkoutDisabled ? -1 : undefined}
            aria-disabled={checkoutDisabled}
            className={cn(
              buttonClasses({
                variant: checkoutDisabled ? 'outline' : 'primary',
                size: 'md',
                className: 'w-full flex-1 justify-center sm:w-auto',
              }),
              checkoutDisabled && 'pointer-events-none cursor-not-allowed opacity-60',
            )}
          >
            {!orderingEnabled ? t('Ordering closed') : t('Go to checkout')}
          </Link>
          {lines.length > 0 && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                if (window.confirm(t('Clear all items from your cart?'))) {
                  clear();
                }
              }}
              className="w-full justify-center sm:w-auto"
            >
              {t('Clear cart')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const CartBar = ({
  subtotal,
  linesCount,
  onOpenCart,
  t,
}: {
  subtotal: number;
  linesCount: number;
  onOpenCart: () => void;
  t: Translator;
}) => {
  if (!linesCount) return null;
  return (
    <StickyFooterPortal>
      <div className="app-footer-fixed pointer-events-none flex justify-center px-4 pb-4 pt-2 lg:hidden">
        <button
          type="button"
          onClick={onOpenCart}
          className="pointer-events-auto flex min-h-14 max-w-full items-center justify-center gap-3 rounded-full bg-slate-900 px-5 py-3 text-base font-semibold text-white shadow-lg transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]"
        >
          <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t('View cart')} · {linesCount}</span>
          <span className="border-l border-white/30 pl-3">{formatCurrency(subtotal)}</span>
        </button>
      </div>
    </StickyFooterPortal>
  );
};

export const MenuClient = ({
  menu,
  orderingEnabled,
  eventId,
  initialActivity,
  editingOrder = false,
}: MenuClientProps) => {
  const [composer, setComposer] = useState<ComposerState>(null);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const t = useTranslations();
  const addLine = useCartStore((store) => store.addLine);
  const lines = useCartStore((store) =>
    getScopedCartLines(store, eventId),
  );
  const scopeEvent = useCartStore((store) => store.scopeEvent);
  const activity = useGroupActivity(eventId, initialActivity);

  const subtotal = useMemo(
    () => calculateCartSubtotal(menu, { lines }),
    [menu, lines],
  );

  const categories = useMemo(
    () =>
      menu.map((category) => ({
        ...category,
        items: (category.items ?? []).filter((item) => item.active),
      })),
    [menu],
  );

  const hasItems = categories.some((category) => category.items.length > 0);
  const popularItemIds = useMemo(
    () => new Set(activity ? getPopularItemIds(activity, 3) : []),
    [activity],
  );

  useEffect(() => {
    scopeEvent(eventId ?? null);
  }, [eventId, scopeEvent]);

  useEffect(() => {
    if (isDesktop) {
      setCartSheetOpen(false);
    }
  }, [isDesktop]);

  const showCartBar = !isDesktop && lines.length > 0 && !cartSheetOpen && !composer;
  const itemCount = lines.reduce((count, line) => count + line.quantity, 0);

  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!liveRegionRef.current) return;
    if (!lines.length) {
      liveRegionRef.current.textContent = '';
      return;
    }
    liveRegionRef.current.textContent = t(
      'Cart updated. {{count}} {{itemsLabel}}, subtotal {{total}}.',
      {
        count: itemCount,
        itemsLabel: itemCount === 1 ? t('item') : t('items'),
        total: formatCurrency(subtotal),
      }
    );
  }, [lines.length, itemCount, subtotal, t]);

  const handleAddLine = ({
    item,
    quantity,
    note,
    selections,
  }: {
    item: MenuItem;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => {
    if (!orderingEnabled || !meetsMinimumQuantity(item, quantity)) return;
    const cartState = useCartStore.getState();
    if (!cartState.hydrated || cartState.eventId !== (eventId ?? null)) {
      scopeEvent(eventId ?? null);
    }
    const lineTotal =
      (item.price_cents + getModifierTotal(item, selections)) * quantity;
    const nextSubtotal = subtotal + lineTotal;
    addLine({
      itemId: item.id,
      quantity,
      note,
      selections,
    });
    toast.success(
      t('{{item}} added to cart', {
        item: item.name,
      }),
      {
        description: t('Cart total {{total}}', {
          total: formatCurrency(nextSubtotal),
        }),
      }
    );

  };

  const handleItemSelect = (item: MenuItem, categoryName: string) => {
    if (orderingEnabled) setComposer({ item, categoryName });
  };

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="sr-only" ref={liveRegionRef} />
      {editingOrder ? (
        <section className="mb-6 rounded-[var(--radius)] border border-blue-200 bg-blue-50 px-4 py-4 text-slate-800">
          <p className="font-semibold">{t('Editing your order')}</p>
          <p className="mt-1 text-sm text-slate-600">
            {t('Update the cart, then go to checkout to save your changes.')}
          </p>
        </section>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={cn('min-w-0 space-y-6', showCartBar && 'pb-20')}>
          {hasItems ? (
            <>
              {orderingEnabled && eventId && activity ? (
                <GroupActivityPreview activity={activity} eventId={eventId} />
              ) : null}
              <nav
                aria-label={t('Categories')}
                className="sticky top-[calc(72px+env(safe-area-inset-top))] z-20 -mx-4 border-b border-slate-200 bg-[var(--bg)] px-4 lg:static lg:mx-0 lg:px-0"
              >
                <div className="flex gap-5 overflow-x-auto overscroll-x-contain py-1">
                  {categories
                    .filter((category) => category.items.length > 0)
                    .map((category) => (
                      <a
                        key={category.id}
                        href={`#category-${category.id}`}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap border-b-2 border-transparent text-base font-semibold text-slate-600 hover:border-[var(--primary)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                      >
                        {category.name}
                      </a>
                    ))}
                </div>
              </nav>
              {categories.map((category) => (
                <section
                  key={category.id}
                  id={`category-${category.id}`}
                  aria-labelledby={`category-heading-${category.id}`}
                  className="scroll-mt-36 space-y-2 lg:scroll-mt-28"
                >
                  <header className="space-y-1">
                    <h2
                      id={`category-heading-${category.id}`}
                      className="text-xl font-semibold text-slate-900"
                    >
                      {category.name}
                    </h2>
                  </header>
                  {category.items.length ? (
                    <div className="grid grid-cols-1 bg-white px-3 sm:grid-cols-2 sm:gap-4 sm:bg-transparent sm:px-0">
                      {category.items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          categoryName={category.name}
                          orderingEnabled={orderingEnabled}
                          orderedCount={activity?.itemCounts[item.id]?.quantity ?? 0}
                          popular={popularItemIds.has(item.id)}
                          onSelect={() => handleItemSelect(item, category.name)}
                          t={t}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-[calc(var(--radius)/1.4)] border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                      {t('Items for this category are coming soon.')}
                    </div>
                  )}
                </section>
              ))}
            </>
          ) : (
            <Card className="text-center" padding="lg">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                {t('Menu updates')}
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                {t('Dishes will appear here soon')}
              </h2>
              <p className="mt-3 text-sm text-slate-600">
                {t('We are refreshing the menu. Check back shortly or')}{' '}
                <Link href="/events" className="font-semibold text-slate-900 underline">
                  {t('browse upcoming pickup windows')}
                </Link>
                .
              </p>
            </Card>
          )}
        </div>
        {isDesktop && (
          <aside className="relative">
            <div className="sticky top-28">
              <Card className="h-full" padding="md">
                <CartContent
                  menu={menu}
                  orderingEnabled={orderingEnabled}
                  layout="drawer"
                  t={t}
                  eventId={eventId}
                  editingOrder={editingOrder}
                />
              </Card>
            </div>
          </aside>
        )}
      </div>
      <MenuComposer
        composer={composer}
        orderingEnabled={orderingEnabled}
        onClose={() => setComposer(null)}
        onAdd={handleAddLine}
        isDesktop={isDesktop}
        t={t}
      />
      {!isDesktop && (
        <Dialog
          open={cartSheetOpen}
          onClose={() => setCartSheetOpen(false)}
          title={t('Your cart')}
          variant="bottom"
        >
          <CartContent
            menu={menu}
            orderingEnabled={orderingEnabled}
            layout="sheet"
            onClose={() => setCartSheetOpen(false)}
            t={t}
            eventId={eventId}
            editingOrder={editingOrder}
          />
        </Dialog>
      )}
      {showCartBar && (
        <CartBar
          subtotal={subtotal}
          linesCount={itemCount}
          onOpenCart={() => setCartSheetOpen(true)}
          t={t}
        />
      )}
    </>
  );
};
