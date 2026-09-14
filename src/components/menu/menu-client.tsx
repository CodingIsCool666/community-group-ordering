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
  getScopedCartLines,
} from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';
import Button from '@/components/ui/button';
import { buttonClasses } from '@/components/ui/button-classes';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { HelperText, Label, ErrorText, Textarea } from '@/components/ui/input';
import { useTranslations } from '@/components/language-provider';
import MobileFooterBar from '@/components/layout/MobileFooterBar';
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
  const disabled = !orderingEnabled;
  return (
    <Card
      padding="sm"
      className="group flex h-full flex-row gap-3 border border-slate-200 transition-transform duration-200 hover:border-slate-300 hover:shadow-[var(--shadow-pop)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--ring)] sm:flex-col sm:gap-5 sm:hover:-translate-y-0.5"
    >
      <div className="w-24 shrink-0 overflow-hidden rounded-[calc(var(--radius)/1.2)] sm:w-full">
        {item.image_url ? (
          <div className="relative h-24 w-full overflow-hidden sm:aspect-[4/3] sm:h-auto">
            <Image
              src={item.image_url}
              alt={item.name}
              fill
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, 640px"
              priority={false}
            />
          </div>
        ) : (
          <div className="flex h-24 w-full items-center justify-center rounded-[calc(var(--radius)/1.2)] bg-[var(--muted)] text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 sm:aspect-[4/3] sm:h-auto">
            {item.name.slice(0, 2)}
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="min-w-0 space-y-1 sm:space-y-1.5">
            <p className="hidden text-sm font-semibold text-slate-500 sm:block sm:text-xs sm:uppercase sm:tracking-[0.2em]">
              {categoryName}
            </p>
            <h3 className="text-base font-semibold leading-snug text-slate-900 sm:text-lg sm:leading-snug">
              {item.name}
            </h3>
            {orderedCount > 0 ? (
              <span
                className={cn(
                  'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-semibold',
                  popular
                    ? 'border-amber-300 bg-amber-100 text-amber-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800',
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
            {item.description ? (
              <p className="line-clamp-2 text-base leading-snug text-slate-600 sm:line-clamp-none sm:leading-relaxed">
                {item.description}
              </p>
            ) : null}
          </div>
          <span className="self-start rounded-full bg-slate-100 px-3 py-1 text-base font-semibold text-slate-700 sm:self-auto sm:px-4 sm:py-1.5 sm:leading-none">
            {formatCurrency(item.price_cents)}
          </span>
        </div>
        {item.options?.length ? (
          <HelperText className="text-sm uppercase tracking-[0.14em] text-slate-500 sm:tracking-[0.2em]">
            {item.options.length === 1
              ? t('One modifier available')
              : t('{{count}} modifiers available', { count: item.options.length })}
          </HelperText>
        ) : null}
        <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {!orderingEnabled && (
            <ErrorText className="text-sm font-semibold uppercase tracking-[0.2em]">
              {t('Ordering closed')}
            </ErrorText>
          )}
          <Button
            variant="primary"
            size="md"
            className="min-h-11 w-full justify-center sm:w-auto"
            onClick={onSelect}
            disabled={disabled}
          >
            {disabled ? t('Closed') : t('Add')}
          </Button>
        </div>
      </div>
    </Card>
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
    setQuantity(1);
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
    if (!valid || !orderingEnabled) return;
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
      title={item.name}
      description={item.description ?? undefined}
      className="space-y-4 px-4 pb-5 pt-4 text-sm sm:space-y-5 sm:px-6 sm:pb-6 sm:text-base lg:text-base"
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
      <div className="flex flex-col items-start gap-3 rounded-[calc(var(--radius)/1.4)] bg-[var(--muted)] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4 sm:py-4">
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
            onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-10 text-center text-base font-semibold text-slate-900">
            {quantity}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Increase quantity')}
            onClick={() => setQuantity((prev) => Math.min(20, prev + 1))}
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
      {(!valid || !orderingEnabled) && (
        <ErrorText className="text-sm">
          {orderingEnabled
            ? t('Select required options to continue.')
            : t('Ordering is closed for this window.')}
        </ErrorText>
      )}
      <div
        className={cn(
          'mt-4 flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between',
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
          disabled={!valid || !orderingEnabled}
          className="w-full flex-1 justify-center sm:w-auto"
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

  const checkoutDisabled = !orderingEnabled || !lines.length;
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
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Your cart')}
          </p>
          <p className="text-base text-slate-500">
            {lines.length
              ? `${lines.length} ${lines.length === 1 ? t('item') : t('items')}`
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
                        onClick={() => updateQuantity(line.lineId, line.quantity - 1)}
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
                        onClick={() => updateQuantity(line.lineId, line.quantity + 1)}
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
                        'w-full justify-center border-slate-200 text-slate-600 hover:border-rose-200 hover:text-rose-600 sm:w-auto',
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
            {checkoutDisabled ? t('Ordering closed') : t('Go to checkout')}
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
  orderingEnabled,
  onOpenCart,
  t,
  eventId,
  editingOrder,
}: {
  subtotal: number;
  linesCount: number;
  orderingEnabled: boolean;
  onOpenCart: () => void;
  t: Translator;
  eventId?: string | null;
  editingOrder?: boolean;
}) => {
  if (!linesCount) return null;
  const disabled = !orderingEnabled;
  const checkoutHref = eventId
    ? `/checkout?event=${encodeURIComponent(eventId)}${editingOrder ? '&editing=1' : ''}`
    : '/checkout';
  return (
    <MobileFooterBar className="md:hidden">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-slate-900 dark:text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300">
            {t('Cart total')}
          </p>
          <p className="text-xl font-semibold">
            {formatCurrency(subtotal)}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <Button
            variant="subtle"
            size="sm"
            onClick={onOpenCart}
            className="w-full justify-center rounded-full sm:w-auto"
          >
            {t('View cart')}
          </Button>
          <Link
            href={disabled ? '#' : checkoutHref}
            aria-disabled={disabled}
            tabIndex={disabled ? -1 : undefined}
            className={cn(
              buttonClasses({
                variant: disabled ? 'outline' : 'primary',
                size: 'md',
                className: 'w-full justify-center gap-2 rounded-full sm:w-auto',
              }),
              disabled && 'pointer-events-none cursor-not-allowed opacity-60',
            )}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden />
            {t('Checkout')}
          </Link>
        </div>
      </div>
    </MobileFooterBar>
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
        count: lines.length,
        itemsLabel: lines.length === 1 ? t('item') : t('items'),
        total: formatCurrency(subtotal),
      }
    );
  }, [lines.length, subtotal, t]);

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
    if ((item.options ?? []).length > 0) {
      setComposer({ item, categoryName });
      return;
    }
    handleAddLine({
      item,
      quantity: 1,
      selections: [],
    });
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
        <div className={cn('space-y-8', showCartBar && 'pb-36')}>
          {hasItems ? (
            <>
              {orderingEnabled && eventId && activity ? (
                <GroupActivityPreview activity={activity} eventId={eventId} />
              ) : null}
              <nav
                aria-label={t('Categories')}
                className="sticky top-[72px] z-20 -mx-4 border-y border-slate-200 bg-[var(--bg)] px-4 py-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0"
              >
                <div className="flex flex-wrap gap-2">
                  {categories
                    .filter((category) => category.items.length > 0)
                    .map((category) => (
                      <a
                        key={category.id}
                        href={`#category-${category.id}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50"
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
                  className="scroll-mt-36 space-y-4 sm:scroll-mt-28"
                >
                  <header className="space-y-1">
                    <p
                      id={`category-heading-${category.id}`}
                      className="text-base font-semibold uppercase tracking-[0.18em] text-slate-500 sm:text-lg sm:tracking-[0.2em]"
                    >
                      {category.name}
                    </p>
                  </header>
                  {category.items.length ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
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
          linesCount={lines.length}
          orderingEnabled={orderingEnabled}
          onOpenCart={() => setCartSheetOpen(true)}
          t={t}
          eventId={eventId}
          editingOrder={editingOrder}
        />
      )}
    </>
  );
};
