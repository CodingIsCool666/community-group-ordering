'use client';

import { useActionState } from 'react';
import type { OrderEvent } from '@/lib/events';
import { formatForDateTimeInput } from '@/lib/time';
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
      className="btn btn-primary w-full sm:w-auto"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

const timeFields = [
  ['start_at', 'Order window start *'],
  ['end_at', 'Order window end *'],
  ['pickup_start', 'Pickup start *'],
  ['pickup_end', 'Pickup end *'],
] as const;

export function EventFields({ event }: { event?: OrderEvent }) {
  const t = useTranslations();

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      <label className="label space-y-2 md:col-span-2">
        {t('Name *')}
        <input name="name" required defaultValue={event?.name} className="input mt-1 font-normal" />
      </label>
      {timeFields.map(([name, label]) => (
        <label key={name} className="label min-w-0">
          {t(label)}
          <input
            type="datetime-local"
            name={name}
            required
            defaultValue={event?.[name] ? formatForDateTimeInput(event[name]) : ''}
            className="input mt-1 min-h-12 min-w-0 px-3 font-normal"
          />
        </label>
      ))}
      <label className="label">
        {t('Pickup location *')}
        <input
          name="pickup_location"
          defaultValue={event?.pickup_location ?? ''}
          required
          className="input mt-1 font-normal"
        />
      </label>
      <label className="label">
        {t('Status')}
        <select name="status" defaultValue={event?.status ?? 'UPCOMING'} className="select mt-1 font-normal">
          <option value="UPCOMING">{t('Upcoming')}</option>
          <option value="OPEN">{t('Open')}</option>
          <option value="CLOSED">{t('Closed')}</option>
        </select>
      </label>
    </div>
  );
}

export default function EventForm() {
  const t = useTranslations();
  const [state, dispatch] = useActionState(createEventAction, initialState);

  return (
    <form className="space-y-4" action={dispatch}>
      <EventFields />
      {state?.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          {t('Event created')}
        </p>
      )}
      <SubmitButton pendingLabel={t('Saving...')} idleLabel={t('Create event')} />
    </form>
  );
}
