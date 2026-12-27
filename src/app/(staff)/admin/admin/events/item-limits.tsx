'use client';

import { useActionState, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from '@/components/language-provider';
import { MAX_EVENT_QUANTITY_LIMIT } from '@/lib/event-quantity-limit';
import type { WindowItemLimitOverride, WindowLimitItem } from '@/lib/window-item-limits';
import { saveWindowItemLimits, type ItemLimitActionState } from './item-limit-actions';

type Props = {
  eventId: string;
  items: WindowLimitItem[];
  overrides: WindowItemLimitOverride[];
  error: string | null;
};
type Draft = { item_id: string; mode: 'default' | 'custom' | 'unlimited'; quantity: string };
const initialState: ItemLimitActionState = {};

function LimitForm({ eventId, items, overrides }: Omit<Props, 'error'>) {
  const t = useTranslations();
  const [state, action, pending] = useActionState(saveWindowItemLimits, initialState);
  const [edited, setEdited] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>(() => items.map((item) => {
    const override = overrides.find((entry) => entry.item_id === item.id);
    return {
      item_id: item.id,
      mode: !override ? 'default' : override.quantity_limit === null ? 'unlimited' : 'custom',
      quantity: String(override?.quantity_limit ?? item.defaultLimit ?? ''),
    };
  }));
  const updateDraft = (id: string, patch: Partial<Pick<Draft, 'mode' | 'quantity'>>) => {
    setEdited(true);
    setDrafts((previous) => previous.map((entry) => entry.item_id === id ? { ...entry, ...patch } : entry));
  };
  const limits = drafts.map((draft) => ({
    item_id: draft.item_id,
    mode: draft.mode,
    quantity_limit: draft.mode === 'custom' && draft.quantity.trim() !== '' ? Number(draft.quantity) : null,
  }));

  return (
    <form action={action} className="space-y-4" onSubmit={() => setEdited(false)}>
      <input type="hidden" name="event_id" value={eventId} />
      <input type="hidden" name="limits" value={JSON.stringify(limits)} />
      <fieldset disabled={pending} className="min-w-0 divide-y divide-slate-200 disabled:opacity-60">
        {items.map((item, index) => {
          const draft = drafts[index];
          const fieldId = `${eventId}-${item.id}`;
          return (
            <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem] md:gap-3">
              <p className="col-span-2 min-w-0 text-sm font-semibold text-slate-900 md:col-span-1">{item.name}</p>
              <div className={draft.mode === 'custom' ? 'min-w-0' : 'col-span-2 min-w-0 md:col-span-1'}>
                <label htmlFor={`${fieldId}-mode`} className="sr-only">{t('Limit setting for {{item}}', { item: item.name })}</label>
                <select
                  id={`${fieldId}-mode`}
                  value={draft.mode}
                  onChange={(event) => updateDraft(item.id, { mode: event.target.value as Draft['mode'] })}
                  className="select min-h-11 min-w-0 px-2 py-2 md:text-sm"
                >
                  <option value="default">{t('Menu default ({{limit}})', { limit: item.defaultLimit ?? t('Unlimited') })}</option>
                  <option value="custom">{t('Custom limit')}</option>
                  <option value="unlimited">{t('Unlimited')}</option>
                </select>
              </div>
              <div className={draft.mode === 'custom' ? 'min-w-0' : 'hidden md:block'}>
                <label htmlFor={`${fieldId}-quantity`} className="sr-only">{t('Quantity limit for {{item}}', { item: item.name })}</label>
                <input
                  id={`${fieldId}-quantity`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_EVENT_QUANTITY_LIMIT}
                  step={1}
                  required={draft.mode === 'custom'}
                  disabled={draft.mode !== 'custom'}
                  value={draft.mode === 'custom' ? draft.quantity : ''}
                  placeholder="—"
                  onChange={(event) => updateDraft(item.id, { quantity: event.target.value })}
                  className="input min-h-11 px-3 py-2 tabular-nums md:text-sm"
                />
              </div>
            </div>
          );
        })}
      </fieldset>
      {state.error && !edited && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
      {state.success && !edited && <p role="status" className="text-sm font-medium text-emerald-700">{t('Item limits saved.')}</p>}
      {edited && <p role="status" className="text-sm text-slate-600">{t('Unsaved changes')}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full sm:w-auto">
        {pending ? t('Saving...') : t('Save item limits')}
      </button>
    </form>
  );
}

export function EventItemLimits({ eventId, items, overrides, error }: Props) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);
  return (
    <details className="group mt-4 border-t border-slate-200 pt-2" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 text-base font-semibold hover:text-[var(--primary)] [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal size={17} aria-hidden />
        {t('Item limits')}
        <ChevronDown size={18} aria-hidden className="ml-auto text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      {expanded && (
        <div className="mt-3 space-y-4">
          <p className="text-sm text-slate-600">{t('Set total item quantities for this window. Existing orders count toward each limit. Set 0 for sold out, or choose Unlimited.')}</p>
          <p className="text-sm text-slate-600">{t('Choose Menu default to follow the limit in the menu editor. Custom limits apply only to this ordering window.')}</p>
          {error ? <p role="alert" className="text-sm text-red-700">{t(error)}</p> : items.length ? (
            <LimitForm key={JSON.stringify(items.map((item) => item.id))} eventId={eventId} items={items} overrides={overrides} />
          ) : <p className="text-sm text-slate-600">{t('Add active menu items before setting window limits.')}</p>}
        </div>
      )}
    </details>
  );
}
