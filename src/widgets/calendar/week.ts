import { DAY, dateFormat, userLocale } from '@/libs/time';

type WeekInfo = { firstDay: number; weekend: number[] };
const weekInfo = (): WeekInfo | undefined => {
  const locale = userLocale() as (Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo }) | undefined;
  return locale?.getWeekInfo?.() ?? locale?.weekInfo;
};

/** Intl uses ISO weekdays (1 = Monday … 7 = Sunday); Date uses 0 = Sunday … 6 = Saturday. */
const fromIso = (day: number) => day % 7;

export const localeFirstDay = () => fromIso(weekInfo()?.firstDay ?? 1);
export const localeWeekend = () => (weekInfo()?.weekend ?? [6, 7]).map(fromIso);
export const weekendDays = (weekend: 'auto' | number[]) => new Set(weekend === 'auto' ? localeWeekend() : weekend);

// 7 Jan 2024 was a Sunday.
export const weekdayName = (day: number) => dateFormat({ weekday: 'short' }).format(new Date(2024, 0, 7 + day));

export const isoWeek = (date: Date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
};
