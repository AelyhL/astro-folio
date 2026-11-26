import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatDate,
  formatDateTime,
  formatMonthDay,
  getEffectiveDate,
  getYear,
  hasCrossDayUpdate,
  isSameDay,
} from '../src/utils/date.ts';
import { formatOutdatedDuration, formatOutdatedNotice } from '../src/utils/date-core.ts';

describe('date.ts', () => {
  it('preserves UTC calendar date for UTC midnight even in negative-offset timezones', () => {
    const d = new Date('2026-05-01T00:00:00.000Z');
    assert.equal(formatDate(d, 'America/New_York'), 'May 1, 2026');
    assert.equal(formatMonthDay(d, 'America/New_York'), 'May 1');
    assert.equal(getYear(d, 'America/New_York'), 2026);
  });

  it('formats explicit timestamps in the requested timezone', () => {
    const d = new Date('2026-05-01T16:30:00.000Z');
    assert.equal(formatDateTime(d, 'Asia/Shanghai'), 'May 2, 2026 00:30');
    assert.equal(formatDateTime(d, 'America/New_York'), 'May 1, 2026 12:30');
  });

  it('handles isSameDay, getEffectiveDate, and invalid dates', () => {
    const a = new Date('2026-05-01T00:00:00.000Z');
    const b = new Date('2026-05-01T12:00:00.000Z');
    assert.equal(isSameDay(a, b, 'UTC'), true);
    assert.equal(hasCrossDayUpdate(a, b, 'UTC'), false);
    assert.equal(hasCrossDayUpdate(a, undefined, 'UTC'), false);
    assert.equal(hasCrossDayUpdate(a, new Date('2026-05-02T00:00:00.000Z'), 'UTC'), true);

    const invalid = new Date('invalid');
    assert.equal(formatDate(invalid), '');
    assert.equal(formatMonthDay(invalid), '');
    assert.equal(formatDateTime(invalid), '');
    assert.equal(getYear(invalid), 0);
    assert.equal(isSameDay(a, invalid), false);

    const publishDate = new Date('2026-01-01');
    const updatedDate = new Date('2026-02-01');
    assert.equal(getEffectiveDate({ data: { publishDate, updatedDate } }), updatedDate);
    assert.equal(getEffectiveDate({ data: { publishDate } }), publishDate);
  });

  it('formats dates with custom FormatDateOptions locales and dateOptions', () => {
    const utcDate = new Date('2026-05-01T00:00:00.000Z');
    const timestamp = new Date('2026-05-01T16:30:00.000Z');

    assert.equal(formatDate(utcDate, { locale: 'zh-CN' }), '2026年5月1日');
    assert.equal(formatMonthDay(utcDate, { locale: 'zh-CN' }), '5月1日');
    assert.equal(
      formatDateTime(timestamp, { locale: 'zh-CN', timeZone: 'Asia/Shanghai' }),
      '2026年5月2日 00:30',
    );

    const isoOptions = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
    assert.equal(formatDate(utcDate, { locale: 'en-CA', dateOptions: isoOptions }), '2026-05-01');
    assert.equal(formatMonthDay(utcDate, { locale: 'en-CA', dateOptions: isoOptions }), '05-01');
    assert.equal(
      formatDateTime(timestamp, {
        locale: 'en-CA',
        timeZone: 'Asia/Shanghai',
        dateOptions: isoOptions,
      }),
      '2026-05-02 00:30',
    );
  });

  it('falls back cleanly in formatMonthDay when dateOptions uses dateStyle', () => {
    const utcDate = new Date('2026-05-01T00:00:00.000Z');
    const timestamp = new Date('2026-05-01T16:30:00.000Z');

    assert.equal(
      formatDate(utcDate, { locale: 'en-US', dateOptions: { dateStyle: 'medium' } }),
      'May 1, 2026',
    );
    assert.equal(
      formatMonthDay(utcDate, { locale: 'en-US', dateOptions: { dateStyle: 'medium' } }),
      'May 1',
    );
    assert.equal(
      formatMonthDay(utcDate, { locale: 'zh-CN', dateOptions: { dateStyle: 'medium' } }),
      '5月1日',
    );
    assert.equal(
      formatDateTime(timestamp, {
        locale: 'zh-CN',
        timeZone: 'Asia/Shanghai',
        dateOptions: { dateStyle: 'medium' },
      }),
      '2026年5月2日 00:30',
    );
  });

  it('preserves UTC midnight date under custom locales and negative timezones, but not in formatDateTime', () => {
    const utcDate = new Date('2026-05-01T00:00:00.000Z');
    const isoOptions = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;

    assert.equal(
      formatDate(utcDate, { locale: 'zh-CN', timeZone: 'America/New_York' }),
      '2026年5月1日',
    );
    assert.equal(
      formatMonthDay(utcDate, { locale: 'zh-CN', timeZone: 'America/New_York' }),
      '5月1日',
    );
    assert.equal(
      formatDate(utcDate, {
        locale: 'en-CA',
        timeZone: 'America/New_York',
        dateOptions: isoOptions,
      }),
      '2026-05-01',
    );
    assert.equal(
      formatDateTime(utcDate, { locale: 'zh-CN', timeZone: 'America/New_York' }),
      '2026年4月30日 20:00',
    );
  });
});

describe('format-outdated.ts', () => {
  it('returns null under 1 completed calendar year and formats 1+ years', () => {
    const now = new Date('2026-05-01T12:00:00.000Z');
    assert.equal(formatOutdatedDuration('2025-05-02', 'UTC', now), null);
    assert.equal(formatOutdatedDuration('2025-05-01', 'UTC', now), '1 year');
    assert.equal(formatOutdatedDuration('2024-05-01', 'UTC', now), '2 years');
    assert.equal(
      formatOutdatedNotice('2025-05-01', 'UTC', now),
      'Last updated over 1 year ago — some details may be out of date.',
    );
  });

  it('handles leap-year dates and caps at 50 years', () => {
    assert.equal(
      formatOutdatedDuration('2024-02-29', 'UTC', new Date('2025-02-28T12:00:00.000Z')),
      null,
    );
    assert.equal(
      formatOutdatedDuration('2024-02-29', 'UTC', new Date('2025-03-01T12:00:00.000Z')),
      '1 year',
    );
    assert.equal(
      formatOutdatedDuration('1960-01-01', 'UTC', new Date('2026-05-01T12:00:00.000Z')),
      '50 years',
    );
  });

  it('returns null for invalid dates', () => {
    assert.equal(formatOutdatedDuration('not-a-date', 'UTC', new Date('2026-05-01')), null);
    assert.equal(formatOutdatedNotice('', 'UTC', new Date('2026-05-01')), null);
  });
});
