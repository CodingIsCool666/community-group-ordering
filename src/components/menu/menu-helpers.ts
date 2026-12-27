import { useEffect, useState } from 'react';
import type { MenuItem, MenuOption } from '@/lib/menu';
import type { CartSelection } from '@/lib/cart';
import { formatCurrency } from '@/lib/utils';
import type { useTranslations } from '@/components/language-provider';

export type ComposerState = {
  item: MenuItem;
  categoryName: string;
} | null;

export type SelectionState = Record<string, Set<string>>;

export type Translator = ReturnType<typeof useTranslations>;

export const useMediaQuery = (query: string) => {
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

export const createInitialSelections = (item: MenuItem): SelectionState => {
  const initial: SelectionState = {};
  (item.options ?? []).forEach((option) => {
    initial[option.id] = new Set<string>();
  });
  return initial;
};

export const selectionStateToList = (state: SelectionState): CartSelection[] =>
  Object.entries(state).flatMap<CartSelection>(([optionId, values]) =>
    Array.from(values).map((valueId) => ({ optionId, valueId })),
  );

const getOption = (item: MenuItem, optionId: string) =>
  item.options?.find((option) => option.id === optionId);

const getOptionValue = (option: MenuOption | undefined, valueId: string) =>
  option?.values?.find((value) => value.id === valueId);

export const getModifierTotal = (item: MenuItem, selections: CartSelection[]) =>
  selections.reduce((sum, selection) => {
    const option = getOption(item, selection.optionId);
    const value = getOptionValue(option, selection.valueId);
    return sum + (value?.price_delta_cents ?? 0);
  }, 0);

export const getSelectionSummary = (item: MenuItem, state: SelectionState) => {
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

export const getLineSelectionLabels = (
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

export const isSelectionValid = (item: MenuItem, state: SelectionState) =>
  (item.options ?? []).every((option) => {
    const selected = state[option.id];
    if (option.required) {
      return selected && selected.size > 0;
    }
    return true;
  });

export const formatDelta = (delta: number | null | undefined, t: Translator) => {
  if (!delta) return t('Included');
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(delta))}`;
};

