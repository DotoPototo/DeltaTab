import { computed, ref } from 'vue';
import { useNow } from '@/composables/useNow';
import { useResource } from '@/composables/useResource';
import { hasConsent } from '@/libs/dataConsent';
import { DAY } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import { fetchHolidays, holidayYears, holidaysByDate, localeCountry } from './holidays';
import type { CalendarConfig } from './index';
import { localeFirstDay, weekendDays } from './week';

export const useCalendar = () => {
  const config = useWidgetConfig<CalendarConfig>();
  const now = useNow();

  const country = computed(() => (config.value.country === 'auto' ? localeCountry() : config.value.country));
  const firstDay = computed(() => (config.value.weekStart === 'auto' ? localeFirstDay() : config.value.weekStart));
  const weekend = computed(() => weekendDays(config.value.weekend));
  const offset = ref(0);
  const viewed = computed(() => {
    const d = new Date(now.value);
    return new Date(d.getFullYear(), d.getMonth() + offset.value, 1);
  });
  const years = computed(() => holidayYears(new Date(now.value), viewed.value));

  // Separate resources, so browsing months never refetches (or blanks) the years already shown.
  const holidayResource = (yearsOf: () => number[]) =>
    useResource({
      key: () => (country.value && yearsOf().length && hasConsent('calendar') ? `holidays:${country.value}:${yearsOf().join(',')}` : null),
      fetcher: () => fetchHolidays(country.value, yearsOf()),
      ttl: 7 * DAY,
    });
  const resource = holidayResource(() => years.value.current);
  const resources = [resource, ...[0, 1].map((slot) => holidayResource(() => years.value.browsed[slot]!))];

  const holidays = computed(() => holidaysByDate(resources.flatMap((r) => r.data ?? [])));
  const failed = computed(() => resources.find((r) => r.error));

  return { config, country, firstDay, weekend, holidays, resource, failed, now, offset, viewed };
};
