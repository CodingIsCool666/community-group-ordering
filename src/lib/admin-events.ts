export type AdminEventLike = {
  id: string;
  name: string;
  start_at: string;
  end_at: string;
  pickup_start: string;
  pickup_end: string;
  status: 'UPCOMING' | 'OPEN' | 'CLOSED';
};

const timestamp = (value: string) => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const isCurrentOrUpcoming = (event: AdminEventLike, now: Date) => {
  const nowMs = now.getTime();
  return event.status === 'OPEN' || (event.status === 'UPCOMING' && timestamp(event.end_at) >= nowMs);
};

export const sortAdminEvents = <T extends AdminEventLike>(
  events: T[],
  now: Date = new Date(),
) =>
  [...events].sort((a, b) => {
    const aActive = isCurrentOrUpcoming(a, now);
    const bActive = isCurrentOrUpcoming(b, now);

    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }

    if (aActive && bActive) {
      return timestamp(a.start_at) - timestamp(b.start_at);
    }

    return timestamp(b.start_at) - timestamp(a.start_at);
  });

export const getDashboardDefaultEventIds = (
  events: AdminEventLike[],
  now: Date = new Date(),
) => {
  const sortedEvents = sortAdminEvents(events, now);
  const openEvents = sortedEvents.filter((event) => event.status === 'OPEN');
  if (openEvents.length > 0) {
    return openEvents.map((event) => event.id);
  }

  const nextUpcoming = sortedEvents.find(
    (event) => event.status === 'UPCOMING' && isCurrentOrUpcoming(event, now),
  );
  if (nextUpcoming) return [nextUpcoming.id];

  return sortedEvents[0] ? [sortedEvents[0].id] : [];
};

export const restoreDashboardEventIds = (
  storedIds: string[],
  liveEventIds: string[],
  defaultEventIds: string[],
) => {
  if (storedIds.length === 0) return [];
  const liveIdSet = new Set(liveEventIds);
  const validStoredIds = storedIds.filter((id) => liveIdSet.has(id));
  return validStoredIds.length > 0 ? validStoredIds : [...defaultEventIds];
};

const shiftIso = (value: string, days: number, timeZone: string) => {
  const parsed = timestamp(value);
  if (!parsed) return value;
  const localTimestamp = formatInTimeZone(
    new Date(parsed),
    timeZone,
    "yyyy-MM-dd'T'HH:mm:ss.SSS",
  );
  const shiftedLocalDate = new Date(`${localTimestamp}Z`);
  shiftedLocalDate.setUTCDate(shiftedLocalDate.getUTCDate() + days);
  const shiftedLocalTimestamp = shiftedLocalDate.toISOString().slice(0, -1);
  return fromZonedTime(shiftedLocalTimestamp, timeZone).toISOString();
};

export const shiftEventTemplateByDays = <T extends AdminEventLike>(
  event: T,
  days: number,
  timeZone: string = RESTAURANT_TZ,
) => ({
  name: event.name,
  start_at: shiftIso(event.start_at, days, timeZone),
  end_at: shiftIso(event.end_at, days, timeZone),
  pickup_start: shiftIso(event.pickup_start, days, timeZone),
  pickup_end: shiftIso(event.pickup_end, days, timeZone),
  pickup_location: 'pickup_location' in event && typeof event.pickup_location === 'string'
    ? event.pickup_location
    : '',
  status: 'UPCOMING' as const,
});
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { RESTAURANT_TZ } from '@/lib/config';
