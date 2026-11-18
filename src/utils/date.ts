import { siteConfig } from '../site.config.ts';
import {
  type CalendarDayParts,
  getCachedDateTimeFormat,
  getCalendarDayParts,
  isUtcMidnight,
  isValidDate,
} from './date-core.ts';

interface FormatDateOptions {
  locale?: string;
  timeZone?: string;
  dateOptions?: Intl.DateTimeFormatOptions;
}

interface ResolvedFormatOptions {
  locale: string;
  timeZone: string;
  dateOptions: Intl.DateTimeFormatOptions;
}

function resolveFormatOptions(
  timezoneOrOptions?: string | FormatDateOptions,
): ResolvedFormatOptions {
  if (typeof timezoneOrOptions === 'string') {
    return {
      locale: siteConfig.locale.dateLocale,
      timeZone: timezoneOrOptions || siteConfig.locale.timeZone,
      dateOptions: siteConfig.locale.dateOptions,
    };
  }
  return {
    locale: timezoneOrOptions?.locale || siteConfig.locale.dateLocale,
    timeZone: timezoneOrOptions?.timeZone || siteConfig.locale.timeZone,
    dateOptions: timezoneOrOptions?.dateOptions ?? siteConfig.locale.dateOptions,
  };
}

function deriveMonthDayOptions(
  dateOptions: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatOptions {
  if (dateOptions.dateStyle !== undefined || dateOptions.timeStyle !== undefined) {
    return { month: 'short', day: 'numeric' };
  }
  const rest = Object.fromEntries(
    Object.entries(dateOptions).filter(([key, value]) => key !== 'year' && value !== undefined),
  ) as Intl.DateTimeFormatOptions;
  if (rest.month === undefined && rest.day === undefined) {
    return { ...rest, month: 'short', day: 'numeric' };
  }
  return rest;
}

function getCalendarParts(date: Date, timezone?: string): CalendarDayParts | null {
  return getCalendarDayParts(date, timezone || siteConfig.locale.timeZone);
}

function formatCalendarDate(
  date: Date,
  timezoneOrOptions: string | FormatDateOptions | undefined,
  monthDayOnly: boolean,
): string {
  if (!isValidDate(date)) return '';
  const { locale, timeZone, dateOptions } = resolveFormatOptions(timezoneOrOptions);
  const effectiveTimeZone = isUtcMidnight(date) ? 'UTC' : timeZone;
  return getCachedDateTimeFormat(locale, {
    ...(monthDayOnly ? deriveMonthDayOptions(dateOptions) : dateOptions),
    timeZone: effectiveTimeZone,
  }).format(date);
}

export function formatDate(date: Date, timezoneOrOptions?: string | FormatDateOptions): string {
  return formatCalendarDate(date, timezoneOrOptions, false);
}

export function formatMonthDay(date: Date, timezoneOrOptions?: string | FormatDateOptions): string {
  return formatCalendarDate(date, timezoneOrOptions, true);
}

export function formatDateTime(date: Date, timezoneOrOptions?: string | FormatDateOptions): string {
  if (!isValidDate(date)) return '';
  const { locale, timeZone, dateOptions } = resolveFormatOptions(timezoneOrOptions);
  const dateText = getCachedDateTimeFormat(locale, {
    ...dateOptions,
    timeZone,
  }).format(date);
  const timeText = getCachedDateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date);
  return `${dateText} ${timeText}`;
}

export function getYear(date: Date, timezone?: string): number {
  const parts = getCalendarParts(date, timezone);
  return parts ? parts.year : 0;
}

export function getEffectiveDate(entry: { data: { publishDate: Date; updatedDate?: Date } }): Date {
  return entry.data.updatedDate ?? entry.data.publishDate;
}

export function isSameDay(a: Date, b: Date, timezone?: string): boolean {
  const pa = getCalendarParts(a, timezone);
  const pb = getCalendarParts(b, timezone);
  if (!pa || !pb) return false;
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

export function hasCrossDayUpdate(
  publishDate: Date,
  updatedDate?: Date,
  timezone?: string,
): boolean {
  return updatedDate !== undefined && !isSameDay(publishDate, updatedDate, timezone);
}
