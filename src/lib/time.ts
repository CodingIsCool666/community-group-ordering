import { isSameDay } from 'date-fns';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { RESTAURANT_TZ } from './config';

export const formatTz = (date: string | number | Date, token = 'MMM d h:mma') =>
  formatInTimeZone(new Date(date), RESTAURANT_TZ, token);

export const nowInTz = () =>
  formatInTimeZone(new Date(), RESTAURANT_TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");

export const isBetween = (date: Date, start: Date, end: Date) =>
  date >= start && date <= end;

export const formatForDateTimeInput = (date: string | number | Date) =>
  formatInTimeZone(new Date(date), RESTAURANT_TZ, "yyyy-MM-dd'T'HH:mm");

export const localInputToUtcIso = (input: string) =>
  input ? fromZonedTime(input, RESTAURANT_TZ).toISOString() : input;

const fullDateToken = 'eeee, MMM d';
const timeToken = 'h:mma';
const dateTimeToken = `${fullDateToken} ${timeToken}`;

const formatLocal = (value: string | number | Date, token: string) =>
  formatInTimeZone(new Date(value), RESTAURANT_TZ, token);

export const formatWindowRange = (start: string, end: string) => {
  if (isSameDay(new Date(start), new Date(end))) {
    return `${formatLocal(start, fullDateToken)} from ${formatLocal(
      start,
      timeToken,
    )} to ${formatLocal(end, timeToken)}`;
  }

  return `${formatLocal(start, dateTimeToken)} to ${formatLocal(
    end,
    dateTimeToken,
  )}`;
};
