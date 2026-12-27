'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { createEventAction, type EventFormState } from './actions';
import { useTranslations } from '@/components/language-provider';

const initialState: EventFormState = {};

const SubmitButton = ({
  pendingLabel,
  idleLabel,
}: {
  pendingLabel: string;
  idleLabel: string;
}) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-50"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

export default function EventForm() {
  const t = useTranslations();
  const [state, dispatch] = useActionState(createEventAction, initialState);

  return (
    <form className="space-y-4" action={dispatch}>
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Name *')}
        </label>
        <input
          name="name"
          required
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Order window start *')}
          </label>
          <input
            type="datetime-local"
            name="start_at"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Order window end *')}
          </label>
          <input
            type="datetime-local"
            name="end_at"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Pickup start *')}
          </label>
          <input
            type="datetime-local"
            name="pickup_start"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Pickup end *')}
          </label>
          <input
            type="datetime-local"
            name="pickup_end"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Pickup location *')}
        </label>
        <input
          name="pickup_location"
          placeholder={t('123 Main St, Austin, TX')}
          required
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Status')}
        </label>
        <select
          name="status"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="UPCOMING">{t('Upcoming')}</option>
          <option value="OPEN">{t('Open')}</option>
          <option value="CLOSED">{t('Closed')}</option>
        </select>
      </div>
      {state?.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-600">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
          {t('Event created')}
        </p>
      )}
      <SubmitButton pendingLabel={t('Saving...')} idleLabel={t('Create event')} />
    </form>
  );
}
