'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { createEventAction, type EventFormState } from './actions';
import { formatForDateTimeInput } from '@/lib/time';
import { useTranslations } from '@/components/language-provider';

const initialState: EventFormState = {};

type EventTemplate = {
  name: string;
  start_at: string;
  end_at: string;
  pickup_start: string;
  pickup_end: string;
  pickup_location: string;
  status: 'UPCOMING' | 'OPEN' | 'CLOSED';
} | null;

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

export default function EventForm({ template = null }: { template?: EventTemplate }) {
  const t = useTranslations();
  const [state, dispatch] = useActionState(createEventAction, initialState);
  const defaults = template
    ? {
        name: template.name,
        startAt: formatForDateTimeInput(template.start_at),
        endAt: formatForDateTimeInput(template.end_at),
        pickupStart: formatForDateTimeInput(template.pickup_start),
        pickupEnd: formatForDateTimeInput(template.pickup_end),
        pickupLocation: template.pickup_location,
        status: template.status,
      }
    : null;

  return (
    <form className="space-y-4" action={dispatch}>
      {defaults && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Create event')}
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{defaults.name}</p>
        </div>
      )}
      <div className="space-y-2">
        <label
          htmlFor="event-name"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
        >
          {t('Name *')}
        </label>
        <input
          id="event-name"
          name="name"
          required
          defaultValue={defaults?.name}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="event-start-at"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            {t('Order window start *')}
          </label>
          <input
            id="event-start-at"
            type="datetime-local"
            name="start_at"
            required
            defaultValue={defaults?.startAt}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label
            htmlFor="event-end-at"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            {t('Order window end *')}
          </label>
          <input
            id="event-end-at"
            type="datetime-local"
            name="end_at"
            required
            defaultValue={defaults?.endAt}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label
            htmlFor="event-pickup-start"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            {t('Pickup start *')}
          </label>
          <input
            id="event-pickup-start"
            type="datetime-local"
            name="pickup_start"
            required
            defaultValue={defaults?.pickupStart}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-2">
          <label
            htmlFor="event-pickup-end"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
          >
            {t('Pickup end *')}
          </label>
          <input
            id="event-pickup-end"
            type="datetime-local"
            name="pickup_end"
            required
            defaultValue={defaults?.pickupEnd}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label
          htmlFor="event-pickup-location"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
        >
          {t('Pickup location *')}
        </label>
        <input
          id="event-pickup-location"
          name="pickup_location"
          placeholder={t('123 Main St, Austin, TX')}
          required
          defaultValue={defaults?.pickupLocation}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <div className="space-y-2">
        <label
          htmlFor="event-status"
          className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
        >
          {t('Status')}
        </label>
        <select
          id="event-status"
          name="status"
          defaultValue={defaults?.status ?? 'UPCOMING'}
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
