import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings } from '@/widgets/types';

export interface ClockZone {
  tz: string;
  label: string;
}

export type ClockStyle = 'cards' | 'analog' | 'list';

export interface ClocksConfig {
  zones: ClockZone[];
  // Cards and analogue need room: in a short slot both fall back to the list.
  style: ClockStyle;
}

export const zoneCity = (tz: string) => tz.slice(tz.lastIndexOf('/') + 1).replaceAll('_', ' ');

const defaults = (): ClocksConfig => ({
  zones: ['America/Los_Angeles', 'America/New_York', 'Europe/London', 'Asia/Tokyo'].map((tz) => ({ tz, label: zoneCity(tz) })),
  style: 'cards',
});

export default defineWidget<ClocksConfig>({
  type: 'clocks',
  name: 'World Clocks',
  description: 'Time across your team’s time zones, with day/night at a glance.',
  icon: 'material-symbols:public-rounded',
  defaults,
  sanitise: (config) => {
    const c = mergeDefaults(defaults(), config);
    return { ...c, zones: uniqueBy(c.zones.filter(hasStrings<ClockZone>('tz', 'label')), (z) => z.tz) };
  },
  view: lazy(() => import('./ClocksWidget.vue')),
  settings: lazy(() => import('./ClocksSettings.vue')),
});
