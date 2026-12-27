'use client';

import {
  FormEvent,
  useActionState,
  useEffect,
  useState,
} from 'react';
import { useFormStatus } from 'react-dom';
import type { OrderEvent } from '@/lib/events';
import { buildPortableMenuUrl } from '@/lib/public-url';
import { formatWindowRange } from '@/lib/time';
import { Check, Link2, MapPin } from 'lucide-react';
import { EventFields } from './event-form';
import {
  deleteEventFormAction,
  setEventStatusAction,
  updateEventAction,
  type EventUpdateState,
} from './actions';
import { useLanguage, useTranslations } from '@/components/language-provider';
import { EventItemLimits } from './item-limits';
import type { WindowLimitItem, WindowItemLimitOverride } from '@/lib/window-item-limits';

type EventRowProps = {
  event: OrderEvent;
  limitItems: WindowLimitItem[];
  itemLimits: WindowItemLimitOverride[];
  limitsError: string | null;
};

const updateInitialState: EventUpdateState = {};

const statusStyles: Record<OrderEvent['status'], string> = {
  UPCOMING: 'bg-sky-100 text-sky-700',
  OPEN: 'bg-emerald-100 text-emerald-700',
  CLOSED: 'bg-slate-200 text-slate-600',
};

type CopyState = 'idle' | 'loading' | 'copied' | 'error';

const copyText = async (value: string) => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Some embedded browsers expose Clipboard API but block it.
    }
  }

  const textarea = document.createElement('textarea');
  const previouslyFocused = document.activeElement;
  textarea.value = value;
  textarea.readOnly = true;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, value.length);
    if (!document.execCommand('copy')) {
      throw new Error('Copy command failed');
    }
  } finally {
    textarea.remove();
    if (previouslyFocused instanceof HTMLElement) {
      previouslyFocused.focus();
    }
  }
};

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
      className="btn btn-primary w-full sm:w-auto"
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
      className="btn btn-ghost shrink-0 px-3 py-2 text-sm"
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
      className="btn px-3 py-2 text-sm text-red-700 hover:bg-red-50"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

export default function EventRow({ event, limitItems, itemLimits, limitsError }: EventRowProps) {
  const { locale } = useLanguage();
  const t = useTranslations();
  const [rawState, dispatch] = useActionState(
    updateEventAction,
    updateInitialState,
  );
  const [feedback, setFeedback] = useState<EventUpdateState>({});
  const [editing, setEditing] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const statusLabel =
    event.status === 'OPEN'
      ? t('Open')
      : event.status === 'CLOSED'
      ? t('Closed')
      : t('Upcoming');
  const fieldId = (name: string) => `event-${event.id}-${name}`;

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

  const copyMenuLink = async () => {
    setCopyState('loading');

    try {
      await copyText(buildPortableMenuUrl(event.id, window.location.origin));
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };

  const copyButtonLabel =
    copyState === 'loading'
      ? t('Copying...')
      : copyState === 'copied'
        ? t('Copied')
        : t('Copy menu link');

  const copyFeedback =
    copyState === 'copied'
      ? t('Copied')
      : copyState === 'error'
        ? t('Copy failed. Try again.')
        : '';

  return (
    <div className="card rounded-2xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-900">{event.name}</h3>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[event.status]}`}>
              {statusLabel}
            </span>
          </div>
          {event.pickup_location && (
            <p className="flex items-start gap-1.5 text-sm text-slate-600">
              <MapPin className="mt-0.5 shrink-0" size={15} aria-hidden />
              <span className="sr-only">{t('Pickup location:')}</span>
              {event.pickup_location}
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <form
            action={setEventStatusAction}
            className="flex min-w-0 items-center gap-1 rounded-full bg-slate-100 p-1"
          >
            <input type="hidden" name="event_id" value={event.id} />
            <select
              name="status"
              defaultValue={event.status}
              aria-label={t('Event status')}
              className="min-h-11 min-w-0 rounded-full px-2 text-base font-medium text-slate-700 sm:text-sm"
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
            className="btn btn-ghost px-4 py-2 text-sm"
          >
            {editing ? t('Cancel') : t('Edit')}
          </button>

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

      <dl className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-sm md:grid-cols-2">
        <div>
          <dt className="mb-1 font-semibold text-slate-600">{t('Order window')}</dt>
          <dd>{formatWindowRange(event.start_at, event.end_at, locale)}</dd>
        </div>
        <div>
          <dt className="mb-1 font-semibold text-slate-600">{t('Pickup window')}</dt>
          <dd>{formatWindowRange(event.pickup_start, event.pickup_end, locale)}</dd>
        </div>
      </dl>

      {event.status === 'OPEN' && (
        <div className="mt-4">
          <button
            type="button"
            onClick={copyMenuLink}
            disabled={copyState === 'loading'}
            aria-busy={copyState === 'loading'}
            aria-describedby={fieldId('copy-feedback')}
            className="btn w-full bg-[var(--tint)] text-sm text-[var(--primary)] hover:bg-[#ffe4d8] sm:w-auto"
          >
            {copyState === 'copied' ? <Check size={17} aria-hidden /> : <Link2 size={17} aria-hidden />}
            {copyButtonLabel}
          </button>
          <p
            id={fieldId('copy-feedback')}
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={copyState === 'error' ? 'mt-2 text-sm font-medium text-red-700' : 'sr-only'}
          >
            {copyFeedback}
          </p>
        </div>
      )}

      <EventItemLimits eventId={event.id} items={limitItems} overrides={itemLimits} error={limitsError} />

      {feedback?.error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {feedback.error}
        </p>
      )}

      {feedback?.success && !editing && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          {t('Event updated')}
        </p>
      )}

      {editing && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <form className="space-y-4" action={dispatch}>
            <input type="hidden" name="id" value={event.id} />
            <EventFields event={event} />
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
