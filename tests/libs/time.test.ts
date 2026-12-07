import { describe, test, expect } from 'bun:test';
import {
  DAY,
  HOUR,
  MINUTE,
  addDays,
  dateKey,
  formatAge,
  formatDayLabel,
  formatRelative,
  formatTime,
  isSameDay,
  localeRegion,
  startOfDay,
  timeSegments,
} from '@/libs/time';

const NOW = new Date(2026, 9, 29, 12, 0, 0).getTime();

describe('formatAge', () => {
  test('rounds sub-minute ages up to 1m', () => {
    expect(formatAge(NOW - 5000, NOW)).toBe('1m');
  });

  test('picks the largest whole unit', () => {
    expect(formatAge(NOW - 42 * MINUTE, NOW)).toBe('42m');
    expect(formatAge(NOW - 5 * HOUR, NOW)).toBe('5h');
    expect(formatAge(NOW - 3 * DAY, NOW)).toBe('3d');
    expect(formatAge(NOW - 800 * DAY, NOW)).toBe('2y');
  });

  test('clamps future timestamps', () => {
    expect(formatAge(NOW + HOUR, NOW)).toBe('1m');
  });
});

describe('formatRelative', () => {
  test('formats past and future', () => {
    expect(formatRelative(NOW - 2 * HOUR, NOW)).toContain('2');
    expect(formatRelative(NOW + 3 * DAY, NOW)).toContain('3');
  });

  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'narrow' });

  test('counts days on the calendar, not in 24-hour blocks', () => {
    const wednesday7am = new Date(2026, 9, 28, 7).getTime();
    const monday8am = new Date(2026, 9, 26, 8).getTime();
    expect(formatRelative(monday8am, wednesday7am)).toBe(rtf.format(-2, 'day'));
  });

  test('a year less a few days reads as last year', () => {
    expect(formatRelative(NOW - 362 * DAY, NOW)).toBe(rtf.format(-1, 'year'));
  });

  test('an invalid date formats as nothing', () => {
    expect(formatRelative(NaN, NOW)).toBe('');
    expect(formatRelative(Infinity, NOW)).toBe('');
  });
});

describe('day helpers', () => {
  test('startOfDay zeroes the clock', () => {
    const d = startOfDay(NOW);
    expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([0, 0, 0]);
  });

  test('addDays crosses month boundaries', () => {
    expect(addDays(new Date(2026, 9, 31), 1).getMonth()).toBe(10);
  });

  test('dateKey pads and uses local dates', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('isSameDay', () => {
    expect(isSameDay(NOW, startOfDay(NOW))).toBe(true);
    expect(isSameDay(NOW, addDays(NOW, 1))).toBe(false);
  });

  test('formatDayLabel uses relative words near today', () => {
    expect(formatDayLabel(NOW, NOW).toLowerCase()).toBe('today');
    expect(formatDayLabel(addDays(NOW, 1), NOW).toLowerCase()).toBe('tomorrow');
  });
});

describe('formatTime in another time zone', () => {
  test('shows the wall-clock time of the given zone', () => {
    const instant = Date.UTC(2026, 9, 29, 10, 48); // 10:48 UTC
    expect(formatTime(instant, false, { timeZone: 'Asia/Tokyo' })).toBe('19:48');
    expect(formatTime(instant, false, { timeZone: 'Europe/London' })).toBe('10:48');
  });

  test('a 24-hour clock keeps the leading zero; a 12-hour one drops it', () => {
    const morning = Date.UTC(2026, 9, 29, 7, 5);
    expect(formatTime(morning, false, { timeZone: 'UTC' })).toBe('07:05');
    expect(formatTime(morning, true, { timeZone: 'UTC' })).toMatch(/^7:05/);
  });
});

describe('timeSegments', () => {
  const evening = Date.UTC(2026, 9, 29, 18, 36);
  const opts = { timeZone: 'UTC' };

  test('sets the day period and its space apart from the digits', () => {
    const segments = timeSegments(evening, true, opts);
    expect(segments.filter((s) => !s.period).map((s) => s.text)).toEqual(['6:36']);
    expect(segments.filter((s) => s.period).map((s) => s.text.trim())).toEqual(['PM']);
    expect(segments.map((s) => s.text).join('')).toBe(formatTime(evening, true, opts));
  });

  test('a 24-hour clock is all digits', () => {
    expect(timeSegments(evening, false, opts)).toEqual([{ text: '18:36', period: false }]);
  });
});

describe('localeRegion', () => {
  const withLanguage = (language: string, run: () => void) => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'language');
    Object.defineProperty(navigator, 'language', { value: language, configurable: true });
    try {
      run();
    } finally {
      if (original) Object.defineProperty(navigator, 'language', original);
      else delete (navigator as { language?: string }).language;
    }
  };

  test('reads the region from the browser language', () => {
    withLanguage('en-GB', () => expect(localeRegion()).toBe('GB'));
    withLanguage('de', () => expect(localeRegion()).toBe('DE'));
  });

  test('an unparseable language has no region instead of throwing', () => {
    withLanguage('not a locale!', () => expect(localeRegion()).toBeUndefined());
  });
});
