import { lazy } from '@/libs/lazy';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings } from '@/widgets/types';
import type { WeatherLocation } from './api';

export interface WeatherConfig {
  location: WeatherLocation | null;
}

const defaults = (): WeatherConfig => ({ location: null });

const isLocation = (value: unknown): value is WeatherLocation =>
  hasStrings<WeatherLocation>('name')(value) && Number.isFinite(value.latitude) && Number.isFinite(value.longitude);

export default defineWidget<WeatherConfig>({
  type: 'weather',
  name: 'Weather',
  description: 'Current conditions, the next 24 hours of temperature and rain, and the week ahead.',
  icon: 'material-symbols:partly-cloudy-day-outline-rounded',
  defaults,
  sanitise: (config) => {
    const { location, ...c } = mergeDefaults(defaults(), config);
    return { ...c, location: isLocation(location) ? location : null };
  },
  permissions: () => ({ consent: 'weather' }),
  permissionReason:
    'Weather sends the place you choose (and what you type when searching for it) to Open-Meteo, a free weather service, to get its forecast. Nothing else.',
  view: lazy(() => import('./WeatherWidget.vue')),
  settings: lazy(() => import('./WeatherSettings.vue')),
  glance: lazy(() => import('./WeatherGlance.vue')),
});
