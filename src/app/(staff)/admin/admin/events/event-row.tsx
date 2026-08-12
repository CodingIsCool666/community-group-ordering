'use client';

import Link from 'next/link';
import {
  FormEvent,
  useActionState,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useFormStatus } from 'react-dom';
import type { OrderEvent } from '@/lib/events';
import { formatForDateTimeInput, formatWindowRange } from '@/lib/time';
import {
  deleteEventFormAction,
  setEventStatusAction,
  updateEventAction,
  type EventUpdateState,
} from './actions';
import { useLanguage, useTranslations } from '@/components/language-provider';

type EventRowProps = {
  event: OrderEvent;
  templateActive?: boolean;
};

const updateInitialState: EventUpdateState = {};

const statusStyles: Record<OrderEvent['status'], string> = {
  UPCOMING: 'bg-sky-100 text-sky-700',
  OPEN: 'bg-emerald-100 text-emerald-700',
  CLOSED: 'bg-slate-200 text-slate-600',
};

const toLocalInputValue = (iso: string) =>
  iso ? formatForDateTimeInput(iso) : '';

const SaveButton = ({
  idleLabel,
  pendingLabel,
}: {
  idleLabel: string;
  pendingLabel: string;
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

const StatusButton = ({
  idleLabel,
  pendingLabel,
}: {
  idleLabel: string;
  pendingLabel: string;
}) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 hover:bg-slate-100 disabled:opacity-60"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

const DeleteButton = ({
  ariaLabel,
  idleLabel,
  pendingLabel,
}: {
  ariaLabel: string;
  idleLabel: string;
  pendingLabel: string;
}) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={ariaLabel}
      className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

export default function EventRow({ event, templateActive = false }: EventRowProps) {
  const { locale } = useLanguage();
  const t = useTranslations();
  const [rawState, dispatch] = useActionState(
    updateEventAction,
    updateInitialState,
  );
  const [feedback, setFeedback] = useState<EventUpdateState>({});
  const [editing, setEditing] = useState(false);
  const statusLabel =
    event.status === 'OPEN'
      ? t('Open')
      : event.status === 'CLOSED'
      ? t('Closed')
      : t('Upcoming');
  const fieldId = (name: string) => `event-${event.id}-${name}`;

  const defaultValues = useMemo(
    () => ({
      start: toLocalInputValue(event.start_at),
      end: toLocalInputValue(event.end_at),
      pickupStart: toLocalInputValue(event.pickup_start),
      pickupEnd: toLocalInputValue(event.pickup_end),
      pickupLocation: event.pickup_location ?? '',
    }),
    [
      event.start_at,
      event.end_at,
      event.pickup_start,
      event.pickup_end,
      event.pickup_location,
    ],
  );

  useEffect(() => {
    setFeedback(rawState ? { ...rawState } : {});
    if (rawState?.success) {
      setEditing(false);
    }
  }, [rawState]);

  useEffect(() => {
    setFeedback({});
  }, [
    event.name,
    event.start_at,
    event.end_at,
    event.pickup_start,
    event.pickup_end,
    event.pickup_location,
    event.status,
  ]);

  const onDelete = (formEvent: FormEvent<HTMLFormElement>) => {
    const confirmed = window.confirm(
      t(
        'Delete the event "{{name}}"? Orders linked to it will keep their event reference.',
        { name: event.name },
      ),
    );
    if (!confirmed) {
      formEvent.preventDefault();
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.22em] ${statusStyles[event.status]}`}
          >
            {statusLabel}
          </span>
          <h3 className="text-lg font-semibold text-slate-900">
            {event.name}
          </h3>
          {event.pickup_location && (
            <p className="text-xs text-slate-500">
              {t('Pickup location:')}{' '}
              <span className="font-semibold text-slate-700">{event.pickup_location}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            action={setEventStatusAction}
            className="flex items-center gap-2 rounded-full border border-slate-200 px-2 py-1"
          >
            <input type="hidden" name="event_id" value={event.id} />
            <label htmlFor={fieldId('status-quick')} className="sr-only">
              {t('Event status')}
            </label>
            <select
              id={fieldId('status-quick')}
              name="status"
              defaultValue={event.status}
              aria-label={t('Event status')}
              className="rounded-full border border-transparent px-2 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 focus:border-slate-300 focus:outline-none"
            >
              <option value="UPCOMING">{t('Upcoming')}</option>
              <option value="OPEN">{t('Open')}</option>
              <option value="CLOSED">{t('Closed')}</option>
            </select>
            <StatusButton idleLabel={t('Save status')} pendingLabel={t('Saving...')} />
          </form>

          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 hover:bg-slate-100"
          >
            {editing ? t('Cancel') : t('Edit')}
          </button>

          <Link
            href={`/admin/events?template=${encodeURIComponent(event.id)}`}
            aria-current={templateActive ? 'true' : undefined}
            className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
              templateActive
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t('Create event')}
          </Link>

          <form
            action={deleteEventFormAction}
            onSubmit={onDelete}
            className="inline-flex"
          >
            <input type="hidden" name="id" value={event.id} />
            <DeleteButton
              ariaLabel={t('Delete {{name}}', { name: event.name })}
              idleLabel={t('Remove event')}
              pendingLabel={t('Removing...')}
            />
          </form>
        </div>
      </div>

      <div className="mt-3 grid gap-3 text-xs uppercase tracking-wide text-slate-500 md:grid-cols-2">
        <div>
          <span className="font-semibold">{t('Order')}</span>{' '}
          <span className="text-slate-700">
            {formatWindowRange(event.start_at, event.end_at, locale)}
          </span>
        </div>
        <div>
          <span className="font-semibold">{t('Pickup')}</span>{' '}
          <span className="text-slate-700">
            {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
          </span>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {t(
          'Status changes move automatically when the order or pickup window begins and ends. Use the controls above for special cases.',
        )}
      </p>

      {feedback?.error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-600">
          {feedback.error}
        </p>
      )}

      {feedback?.success && !editing && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
          {t('Event updated')}
        </p>
      )}

      {editing && (
        <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-4">
          <form className="space-y-4" action={dispatch}>
            <input type="hidden" name="id" value={event.id} />
            <div className="space-y-2">
              <label
                htmlFor={fieldId('name')}
                className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
              >
                {t('Name *')}
              </label>
              <input
                id={fieldId('name')}
                name="name"
                required
                defaultValue={event.name}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor={fieldId('start-at')}
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
                >
                  {t('Order window start *')}
                </label>
                <input
                  id={fieldId('start-at')}
                  type="datetime-local"
                  name="start_at"
                  required
                  defaultValue={defaultValues.start}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor={fieldId('end-at')}
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
                >
                  {t('Order window end *')}
                </label>
                <input
                  id={fieldId('end-at')}
                  type="datetime-local"
                  name="end_at"
                  required
                  defaultValue={defaultValues.end}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor={fieldId('pickup-start')}
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
                >
                  {t('Pickup start *')}
                </label>
                <input
                  id={fieldId('pickup-start')}
                  type="datetime-local"
                  name="pickup_start"
                  required
                  defaultValue={defaultValues.pickupStart}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor={fieldId('pickup-end')}
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
                >
                  {t('Pickup end *')}
                </label>
                <input
                  id={fieldId('pickup-end')}
                  type="datetime-local"
                  name="pickup_end"
                  required
                  defaultValue={defaultValues.pickupEnd}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label
                htmlFor={fieldId('pickup-location')}
                className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
              >
                {t('Pickup location *')}
              </label>
              <input
                id={fieldId('pickup-location')}
                name="pickup_location"
                required
                defaultValue={defaultValues.pickupLocation}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor={fieldId('status')}
                className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
              >
                {t('Status')}
              </label>
              <select
                id={fieldId('status')}
                name="status"
                defaultValue={event.status}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="UPCOMING">{t('Upcoming')}</option>
                <option value="OPEN">{t('Open')}</option>
                <option value="CLOSED">{t('Closed')}</option>
              </select>
            </div>
            <SaveButton
              idleLabel={t('Save changes')}
              pendingLabel={t('Saving...')}
            />
          </form>
        </div>
      )}
    </div>
  );
}
