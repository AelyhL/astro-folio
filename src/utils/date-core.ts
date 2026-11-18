/**
 * Pure date helpers with zero dependency on `siteConfig`, safe for both
 * server-side utilities and client bundles.
 */

export function isValidDate(date: Date): boolean {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

/**
 * Date-only YAML frontmatter (`YYYY-MM-DD`) and `new Date('YYYY-MM-DD')` parse
 * to UTC midnight (`00:00:00.000Z`). Under negative UTC offsets (e.g.
 * `America/New_York`), converting UTC midnight to local time shifts the date
 * backward by one day. Preserving UTC calendar components for midnight dates
 * keeps date-only values stable across all timezones while preserving exact
 * local formatting in positive-offset zones like `Asia/Shanghai`.
 *
 * @remarks Known trade-off: an explicit-offset datetime that happens to land on
 * `00:00:00.000Z` (e.g. `2026-05-01T20:00:00-04:00`) is indistinguishable from a
 * date-only `Date` after `z.coerce.date()` and will also preserve its UTC date.
 */
export function isUtcMidnight(date: Date): boolean {
  return (
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
}

const MAX_FORMATTER_CACHE_ENTRIES = 128;
const dynamicFormatterCache = new Map<string, Intl.DateTimeFormat>();

function serializeDateFormatOptions(options: Intl.DateTimeFormatOptions): string {
  const entries = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify(entries);
}

/**
 * Return a cached `Intl.DateTimeFormat` instance keyed by `(locale, options)`.
 * Caps cache size to avoid unbounded growth when callers supply dynamic options.
 */
export function getCachedDateTimeFormat(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${serializeDateFormatOptions(options)}`;
  let formatter = dynamicFormatterCache.get(key);
  if (!formatter) {
    if (dynamicFormatterCache.size >= MAX_FORMATTER_CACHE_ENTRIES) {
      dynamicFormatterCache.clear();
    }
    formatter = new Intl.DateTimeFormat(locale, options);
    dynamicFormatterCache.set(key, formatter);
  }
  return formatter;
}

export interface CalendarDayParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Extract calendar year/month/day of `date` in `timeZone`.
 * UTC-midnight dates (date-only frontmatter) preserve their UTC calendar
 * components by default — pass `preserveUtcMidnight: false` for exact instants
 * (e.g. "now") where normal timezone conversion should apply.
 * Returns null for invalid dates.
 */
export function getCalendarDayParts(
  date: Date,
  timeZone: string,
  preserveUtcMidnight = true,
): CalendarDayParts | null {
  if (!isValidDate(date)) return null;

  if (preserveUtcMidnight && isUtcMidnight(date)) {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }

  let year = 0;
  let month = 0;
  let day = 0;
  // Locale and digit width are irrelevant to numeric extraction — any
  // numeric year/month/day formatter yields the same parts.
  const formatter = getCachedDateTimeFormat('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone,
  });
  for (const part of formatter.formatToParts(date)) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
  }
  return { year, month, day };
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_OUTDATED_YEARS = 50;

function parseFromDay(input: Date | string, timeZone: string): CalendarDayParts | null {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const match = DATE_ONLY_RE.exec(trimmed);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
    return getCalendarDayParts(new Date(trimmed), timeZone, true);
  }
  return getCalendarDayParts(input, timeZone, true);
}

function completedYearsBetween(from: CalendarDayParts, current: CalendarDayParts): number {
  let years = current.year - from.year;
  if (current.month < from.month || (current.month === from.month && current.day < from.day)) {
    years -= 1;
  }
  return Math.max(0, years);
}

export function formatOutdatedDuration(
  from: Date | string,
  timeZone = 'UTC',
  now?: Date,
): string | null {
  const tz = timeZone || 'UTC';
  const currentDay = getCalendarDayParts(now ?? new Date(), tz, false);
  if (!currentDay) return null;

  const fromDay = parseFromDay(from, tz);
  if (!fromDay) return null;

  const years = Math.min(completedYearsBetween(fromDay, currentDay), MAX_OUTDATED_YEARS);
  if (years < 1) return null;
  return years === 1 ? '1 year' : `${years} years`;
}

/** Pure helper returning the complete outdated notice string or `null` when
 *  under one completed calendar year (or invalid input). Safe for client bundles
 *  with zero dependency on `siteConfig`. */
export function formatOutdatedNotice(dateStr: string, timeZone = 'UTC', now?: Date): string | null {
  const duration = formatOutdatedDuration(dateStr, timeZone, now);
  return duration ? `Last updated over ${duration} ago — some details may be out of date.` : null;
}
