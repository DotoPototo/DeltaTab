import type { ClockFormat } from '@/libs/settings';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'narrow' });
const compactFormat = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * DAY],
  ['month', 30 * DAY],
  ['week', 7 * DAY],
  ['day', DAY],
  ['hour', HOUR],
  ['minute', MINUTE],
];

export const formatRelative = (timestamp: number, now = Date.now()): string => {
  const diff = timestamp - now;
  if (!Number.isFinite(diff)) return '';
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(diff) < ms) continue;
    // Days are counted on the calendar: 36 hours before a Wednesday morning is Monday, "2 days ago", not "yesterday".
    if (unit === 'day') return relativeFormat.format(daysBetween(now, timestamp), 'day');
    // Twelve 30-day months fall short of a year; they read as "last year", not "12 months ago".
    if (unit === 'month' && Math.abs(Math.trunc(diff / ms)) >= 12) return relativeFormat.format(Math.sign(diff), 'year');
    return relativeFormat.format(Math.trunc(diff / ms), unit);
  }
  return relativeFormat.format(0, 'second');
};

export const formatAge = (timestamp: number, now = Date.now()): string => {
  const diff = Math.max(0, now - timestamp);
  if (diff < HOUR) return `${Math.max(1, Math.floor(diff / MINUTE))}m`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`;
  if (diff < 365 * DAY) return `${Math.floor(diff / DAY)}d`;
  return `${Math.floor(diff / (365 * DAY))}y`;
};

export const formatCompact = (value: number): string => compactFormat.format(value);

export const startOfDay = (date: Date | number): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const addDays = (date: Date | number, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const isSameDay = (a: Date | number, b: Date | number): boolean => startOfDay(a).getTime() === startOfDay(b).getTime();

// Calendar days, whatever the time of day: 1 for tomorrow, -1 for yesterday.
export const daysBetween = (from: Date | number, to: Date | number): number => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY);

// YYYY-MM-DD for the local calendar day, and back. Built from parts: a hand-made ISO string parses as UTC.
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const parseLocalDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};

// The browser's language tag isn't guaranteed to parse.
export const userLocale = (): Intl.Locale | undefined => {
  try {
    return new Intl.Locale(navigator.language);
  } catch {
    return undefined;
  }
};

export const localeRegion = (): string | undefined => userLocale()?.maximize().region;

export const uses12Hour = (format: ClockFormat): boolean => {
  if (format !== 'auto') return format === '12';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? false;
};

const dateFormats = new Map<string, Intl.DateTimeFormat>();

// Cached: Intl constructors are expensive and clocks format every second.
export const dateFormat = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  const key = JSON.stringify(options);
  let format = dateFormats.get(key);
  if (!format) dateFormats.set(key, (format = new Intl.DateTimeFormat(undefined, options)));
  return format;
};

export interface TimeOptions {
  seconds?: boolean;
  timeZone?: string;
}

const timeFormat = (hour12: boolean, { seconds = false, timeZone }: TimeOptions) =>
  dateFormat({ hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12, timeZone });

export const formatTime = (date: Date | number, hour12: boolean, options: TimeOptions = {}): string => timeFormat(hour12, options).format(date);

export const formatHour = (date: Date | number, hour12: boolean, { timeZone }: Pick<TimeOptions, 'timeZone'> = {}): string =>
  dateFormat({ hour: 'numeric', hour12, timeZone }).format(date);

export interface TimeSegment {
  text: string;
  // The day period, such as "PM", with the space that parts it from the digits.
  period: boolean;
}

// So a clock can set the day period smaller. Locales differ on which side of the digits it goes.
export const timeSegments = (date: Date | number, hour12: boolean, options: TimeOptions = {}): TimeSegment[] => {
  const parts = timeFormat(hour12, options).formatToParts(date);
  const isPeriod = (i: number) => parts[i]?.type === 'dayPeriod';
  const segments: TimeSegment[] = [];
  parts.forEach(({ type, value }, i) => {
    const period = isPeriod(i) || (type === 'literal' && !value.trim() && (isPeriod(i - 1) || isPeriod(i + 1)));
    const last = segments.at(-1);
    if (last?.period === period) last.text += value;
    else segments.push({ text: value, period });
  });
  return segments;
};

export const formatDayLabel = (date: Date | number, now = Date.now()): string => {
  const days = daysBetween(now, date);
  if (days === 0 || days === 1 || days === -1) return relativeFormat.format(days, 'day').replace(/^./, (c) => c.toUpperCase());
  return dateFormat({ weekday: 'short', day: 'numeric', month: 'short' }).format(date);
};
