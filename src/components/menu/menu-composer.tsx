'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { MenuItem, MenuOption } from '@/lib/menu';
import type { CartSelection } from '@/lib/cart';
import { cn, formatCurrency } from '@/lib/utils';
import Button from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { HelperText, Label, ErrorText, Textarea } from '@/components/ui/input';
import { type ComposerState, type SelectionState, type Translator, createInitialSelections, selectionStateToList, getModifierTotal, getSelectionSummary, isSelectionValid, formatDelta } from './menu-helpers';

type MenuComposerProps = {
  composer: ComposerState;
  open: boolean;
  maxQuantity: number;
  availabilityReady: boolean;
  soldOut: boolean;
  orderingEnabled: boolean;
  onClose: () => void;
  onAdd: (payload: {
    item: MenuItem;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => boolean;
  isDesktop: boolean;
  t: Translator;
};

export const MenuComposer = ({
  composer,
  open,
  maxQuantity,
  availabilityReady,
  soldOut,
  orderingEnabled,
  onClose,
  onAdd,
  isDesktop,
  t,
}: MenuComposerProps) => {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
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
  const quantityValid = availabilityReady && quantity <= maxQuantity;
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
    if (!valid || !orderingEnabled || !quantityValid) return;
    const payload = {
      item,
      quantity,
      note: note.trim() ? note.trim() : undefined,
      selections: selectionsList,
    };
    if (onAdd(payload)) onClose();
  };

  return (
    <Dialog
      key={item.id}
      animate
      open={open}
      onClose={onClose}
      variant={isDesktop ? 'center' : 'bottom'}
      title={item.name}
      description={item.description ?? undefined}
      className="menu-dialog space-y-5 px-5 pb-5 pt-5 text-sm sm:space-y-5 sm:px-6 sm:pb-6 sm:text-base lg:text-base"
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={onClose}
        aria-label={t('Close composer')}
        className="absolute right-4 top-4 bg-slate-100"
      >
        <X className="h-4 w-4" />
      </Button>
      {item.image_url && item.image_url !== failedPhoto && (
        <div className="relative aspect-[16/9] w-full max-h-64 overflow-hidden rounded-[calc(var(--radius)/1.2)]">
          <Image
            src={item.image_url}
            onError={() => setFailedPhoto(item.image_url)}
            alt={item.name}
            fill
            className="h-full w-full object-cover"
            sizes="(max-width: 640px) 100vw, 640px"
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-700">
            {composer.categoryName}
          </p>
          <p className="text-sm text-slate-600 sm:text-base">
            {t('Base price {{price}}', { price: formatCurrency(item.price_cents) })}
          </p>
        </div>
        <div className="stepper">
          <Button
            variant="plain"
            size="icon"
            aria-label={t('Decrease quantity')}
            disabled={quantity <= 1}
            onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="menu-value-update text-base" key={quantity}>
            {quantity}
          </span>
          <Button
            variant="plain"
            size="icon"
            aria-label={t('Increase quantity')}
            disabled={!availabilityReady || quantity >= Math.min(20, maxQuantity)}
            onClick={() => setQuantity((prev) => Math.min(20, maxQuantity, prev + 1))}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {(item.options ?? []).map((option) => (
        <div key={option.id} className="space-y-3">
          <div className="flex items-start justify-between">
            <Label className="text-[.9375rem] font-semibold text-slate-800">
              {option.name}
            </Label>
            <span className="text-sm font-medium text-slate-600">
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
                      ? 'border-[var(--primary)] bg-[var(--tint)]'
                      : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <div className="flex flex-col">
                   <span className="font-semibold text-slate-900">
                     {value.label}
                   </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-semibold text-slate-700 sm:text-sm">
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
          className="text-[.9375rem] font-semibold text-slate-800"
        >
          {t('Special instructions')}
        </Label>
        <Textarea
          id={noteId}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={280}
          rows={2}
          placeholder={t('Allergies or packing preferences?')}
        />
        <HelperText className="text-sm text-slate-500">
          {t('Optional. We will do our best to accommodate requests.')}
        </HelperText>
      </div>
      {(!valid || !orderingEnabled || !quantityValid) && (
        <ErrorText className="text-sm">
          {!orderingEnabled
            ? t('Ordering is closed for this window.')
            : soldOut ? t('Sold out')
              : !availabilityReady ? t('Availability unavailable')
                : !quantityValid ? t('The available quantity for {{item}} is already in your cart.', { item: item.name })
                  : t('Select required options to continue.')}
        </ErrorText>
      )}
      <div
        className={cn(
          'sticky bottom-0 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white/95 pt-4 backdrop-blur-xl',
          !isDesktop && 'pb-[max(.5rem,env(safe-area-inset-bottom))]',
        )}
      >
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-600">
            {t('Total')}
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {formatCurrency(lineTotal)}
          </span>
        </div>
        <Button
          onClick={handleAdd}
          disabled={!valid || !orderingEnabled || !quantityValid}
          className="w-full flex-1 justify-center sm:w-auto"
        >
          {!orderingEnabled ? t('Ordering closed') : soldOut ? t('Sold out') : t('Add to cart')}
        </Button>
      </div>
    </Dialog>
  );
};
