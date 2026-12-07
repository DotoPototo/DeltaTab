import { describe, test, expect } from 'bun:test';
import { dateKey, fetchHolidays, holidayYears, holidaysByDate, isoWeek } from '@/widgets/calendar/holidays';

describe('calendar helpers', () => {
  test('dateKey pads and uses local dates', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('isoWeek handles year boundaries', () => {
    expect(isoWeek(new Date(2026, 9, 29))).toBe(44);
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53); // Friday 1 Jan 2027 belongs to 2026-W53
    expect(isoWeek(new Date(2024, 11, 30))).toBe(1); // Monday 30 Dec 2024 is 2025-W01
  });
});

describe('holidayYears', () => {
  test('covers this year and next, plus every other year the month grid shows', () => {
    const now = new Date(2026, 10, 9);
    const years = (viewed: Date) => holidayYears(now, viewed);
    expect(years(new Date(2026, 10, 1))).toEqual({ current: [2026, 2027], browsed: [[], []] });
    expect(years(new Date(2026, 0, 1)).browsed).toEqual([[], [2025]]); // January shows late December
    expect(years(new Date(2028, 11, 1)).browsed).toEqual([[2028], [2029]]); // December shows early January
    expect(years(new Date(2024, 5, 1)).browsed).toEqual([[2024], []]);
  });

  test('a browsed year keeps its slot while it stays on screen', () => {
    const now = new Date(2026, 10, 9);
    const months = [10, 11, 12, 13].map((m) => holidayYears(now, new Date(2028, m, 1)).browsed);
    expect(months).toEqual([
      [[2028], []],
      [[2028], [2029]],
      [[2028], [2029]],
      [[], [2029]],
    ]);
  });
});

describe('fetchHolidays', () => {
  test('a country the service does not cover has no holidays', async () => {
    const original = globalThis.fetch;
    const sent: string[] = [];
    globalThis.fetch = (async (url: string) => {
      sent.push(url);
      return new Response(null, { status: url.endsWith('/2026/X%2FY') ? 404 : 204 });
    }) as unknown as typeof fetch;
    try {
      expect(await fetchHolidays('X/Y', [2026, 2027])).toEqual([]);
      expect(sent).toEqual(['https://date.nager.at/api/v3/PublicHolidays/2026/X%2FY', 'https://date.nager.at/api/v3/PublicHolidays/2027/X%2FY']);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('holidaysByDate', () => {
  test('merges same-name holidays on a date, national if any copy is', () => {
    const byDate = holidaysByDate([
      { date: '2026-04-06', name: 'Easter Monday', national: false },
      { date: '2026-04-06', name: 'Easter Monday', national: true },
      { date: '2026-04-06', name: 'Other', national: false },
      { date: '2026-12-25', name: 'Christmas Day', national: true },
    ]);
    expect(byDate.get('2026-04-06')).toEqual([
      { date: '2026-04-06', name: 'Easter Monday', national: true },
      { date: '2026-04-06', name: 'Other', national: false },
    ]);
    expect(byDate.get('2026-12-25')).toHaveLength(1);
  });
});
