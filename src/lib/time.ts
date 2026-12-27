import { isSameDay } from 'date-fns';
import type { Locale as DateFnsLocale } from 'date-fns';
import { enUS, zhTW, zhCN } from 'date-fns/locale';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import type { Locale as AppLocale } from '@/lib/i18n';
import { RESTAURANT_TZ } from './config';

const DATE_LOCALES: Record<AppLocale, DateFnsLocale> = {
  en: enUS,
  'zh-Hant': zhTW,
  'zh-Hans': zhCN,
};

const getDateLocale = (locale: AppLocale = 'en') =>
  DATE_LOCALES[locale] ?? enUS;

const needsChineseDaySuffix = (locale: AppLocale) =>
  locale === 'zh-Hant' || locale === 'zh-Hans';

const withChineseDaySuffix = (
  value: string,
  locale: AppLocale,
  token?: string,
) => {
  if (!needsChineseDaySuffix(locale)) return value;
  if (token && !token.includes('d')) return value;
  const trimmed = value.trim();
  return trimmed.endsWith('日') ? trimmed : `${trimmed}日`;
};

export const formatTz = (
  date: string | number | Date,
  token = 'MMM d h:mma',
  locale: AppLocale = 'en',
) => {
  const zonedDate = new Date(date);

  if (token === 'h:mma') {
    return formatInTimeZone(zonedDate, RESTAURANT_TZ, token, { locale: enUS });
  }

  if (token === 'MMM d h:mma') {
    const datePart = withChineseDaySuffix(
      formatInTimeZone(zonedDate, RESTAURANT_TZ, 'MMM d', {
        locale: getDateLocale(locale),
      }),
      locale,
      'MMM d',
    );
    const timePart = formatInTimeZone(zonedDate, RESTAURANT_TZ, 'h:mma', {
      locale: enUS,
    });
    return `${datePart} ${timePart}`;
  }

  return withChineseDaySuffix(
    formatInTimeZone(zonedDate, RESTAURANT_TZ, token, {
      locale: getDateLocale(locale),
    }),
    locale,
    token,
  );
};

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

const formatDatePart = (
  value: string | number | Date,
  token: string,
  locale: AppLocale,
) =>
  withChineseDaySuffix(
    formatInTimeZone(new Date(value), RESTAURANT_TZ, token, {
      locale: getDateLocale(locale),
    }),
    locale,
    token,
  );

const formatTimePart = (value: string | number | Date, token = timeToken) =>
  formatInTimeZone(new Date(value), RESTAURANT_TZ, token, {
    locale: enUS,
  });

const rangeWords: Record<
  AppLocale,
  { from: string; to: string; range: string }
> = {
  en: { from: 'from', to: 'to', range: 'to' },
  'zh-Hant': { from: '從', to: '至', range: '至' },
  'zh-Hans': { from: '从', to: '至', range: '至' },
};

export const formatWindowRange = (
  start: string,
  end: string,
  locale: AppLocale = 'en',
) => {
  const words = rangeWords[locale] ?? rangeWords.en;
  if (isSameDay(new Date(start), new Date(end))) {
    const datePart = formatDatePart(start, fullDateToken, locale);
    const startTime = formatTimePart(start);
    const endTime = formatTimePart(end);
    return `${datePart} ${words.from} ${startTime} ${words.to} ${endTime}`;
  }

  const startDate = formatDatePart(start, fullDateToken, locale);
  const endDate = formatDatePart(end, fullDateToken, locale);
  const startTime = formatTimePart(start);
  const endTime = formatTimePart(end);
  return `${startDate} ${startTime} ${words.range} ${endDate} ${endTime}`;
};
