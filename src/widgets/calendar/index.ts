import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget } from '@/widgets/types';

export interface CalendarConfig {
  /** Country for public holidays: 'auto' follows the browser's region, '' turns them off. */
  country: string;
  /** First day of the week (0 = Sunday), or 'auto' for the locale's convention. */
  weekStart: 'auto' | number;
  weekend: 'auto' | number[];
  weekNumbers: boolean;
}

const defaults = (): CalendarConfig => ({ country: 'auto', weekStart: 'auto', weekend: 'auto', weekNumbers: false });

const isDay = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;

export default defineWidget<CalendarConfig>({
  type: 'calendar',
  name: 'Calendar',
  description: 'A month at a glance with public holidays, your weekend days and optional week numbers.',
  icon: 'material-symbols:calendar-month-outline-rounded',
  defaults,
  // The union fields, which mergeDefaults would reset whenever they're not 'auto'.
  sanitise: ({ weekStart, weekend, ...config }) => ({
    ...mergeDefaults(defaults(), config),
    weekStart: weekStart === 'auto' || isDay(weekStart) ? weekStart : 'auto',
    weekend: Array.isArray(weekend) && weekend.every(isDay) ? uniqueBy(weekend) : 'auto',
  }),
  // Holidays need the country sent to date.nager.at; with holidays off, nothing leaves the device.
  permissions: (config) => (config.country ? { consent: 'calendar' } : {}),
  permissionReason:
    'Calendar sends your country to date.nager.at, a free public-holiday service, to mark holidays. Nothing else. To skip this, turn holidays off in its settings.',
  view: lazy(() => import('./CalendarWidget.vue')),
  settings: lazy(() => import('./CalendarSettings.vue')),
});
